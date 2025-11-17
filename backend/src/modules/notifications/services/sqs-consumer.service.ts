import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand, Message } from '@aws-sdk/client-sqs';
import { ConfigKey } from '@qc/core/enums';
import { SqsNotificationMessage } from '../interfaces';

@Injectable()
export class SqsConsumerService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(SqsConsumerService.name);
    private readonly sqsClient: SQSClient;
    private readonly queueUrl: string;
    private readonly batchSize: number;
    private readonly pollInterval: number;
    private readonly visibilityTimeout: number;
    private isRunning = false;
    private pollingTimeout: NodeJS.Timeout | null = null;

    constructor(
        private readonly configService: ConfigService,
        private readonly eventEmitter: EventEmitter2,
    ) {
        const accessKeyId = this.configService.get<string>(ConfigKey.AWS_ACCESS_KEY_ID);
        const secretAccessKey = this.configService.get<string>(ConfigKey.AWS_SECRET_ACCESS_KEY);
        const sessionToken = this.configService.get<string>(ConfigKey.AWS_SESSION_TOKEN);

        this.queueUrl = this.configService.get<string>(ConfigKey.AWS_SQS_NOTIFICATION_QUEUE_URL) || '';
        this.batchSize = this.configService.get<number>(ConfigKey.NOTIFICATION_SQS_BATCH_SIZE) || 10;
        this.pollInterval = this.configService.get<number>(ConfigKey.NOTIFICATION_SQS_POLL_INTERVAL) || 20000;
        this.visibilityTimeout = this.configService.get<number>(ConfigKey.NOTIFICATION_SQS_VISIBILITY_TIMEOUT) || 30;

        if (!this.queueUrl) {
            this.logger.warn('SQS Queue URL not configured. Consumer will not start.');
            return;
        }

        // Extract region from queue URL (e.g., https://sqs.eu-central-1.amazonaws.com/...)
        const region = this.extractRegionFromQueueUrl(this.queueUrl);
        this.logger.log(`Extracted region from queue URL: ${region}`);

        // Initialize SQS client
        this.sqsClient = new SQSClient({
            region,
            credentials:
                accessKeyId && secretAccessKey
                    ? {
                          accessKeyId,
                          secretAccessKey,
                          sessionToken, // For SSO credentials
                      }
                    : undefined, // Use IAM role if credentials not provided
        });

        this.logger.log(`SQS Consumer initialized successfully for region: ${region}`);
    }

    /**
     * Extracts the AWS region from an SQS queue URL.
     * Example: https://sqs.eu-central-1.amazonaws.com/123456789/queue-name
     * Returns: eu-central-1
     */
    private extractRegionFromQueueUrl(queueUrl: string): string {
        const match = queueUrl.match(/sqs\.([a-z0-9-]+)\.amazonaws\.com/);
        if (match && match[1]) {
            return match[1];
        }
        // Fallback to config if extraction fails
        const fallbackRegion = this.configService.get<string>(ConfigKey.AWS_REGION) || 'us-east-1';
        this.logger.warn(`Could not extract region from queue URL, using fallback: ${fallbackRegion}`);
        return fallbackRegion;
    }

    /**
     * Starts the SQS consumer when the module initializes.
     * Begins long-polling the queue for messages.
     */
    onModuleInit() {
        if (this.queueUrl && this.sqsClient) {
            this.startConsuming();
        }
    }

    /**
     * Stops the SQS consumer gracefully when the module is destroyed.
     */
    onModuleDestroy() {
        this.stopConsuming();
    }

    /**
     * Starts the continuous polling loop for SQS messages.
     * Uses long-polling (20s wait time) for efficiency.
     */
    private startConsuming(): void {
        this.isRunning = true;
        this.logger.log('SQS Consumer started - polling for messages...');
        this.poll();
    }

    /**
     * Stops the polling loop gracefully.
     */
    private stopConsuming(): void {
        this.isRunning = false;
        if (this.pollingTimeout) {
            clearTimeout(this.pollingTimeout);
        }
        this.logger.log('SQS Consumer stopped');
    }

    /**
     * Polls SQS queue for messages using long-polling.
     * Processes messages and schedules next poll.
     */
    private async poll(): Promise<void> {
        if (!this.isRunning) {
            return;
        }

        try {
            const command = new ReceiveMessageCommand({
                QueueUrl: this.queueUrl,
                MaxNumberOfMessages: this.batchSize,
                WaitTimeSeconds: 20, // Long polling
                VisibilityTimeout: this.visibilityTimeout,
                MessageAttributeNames: ['All'],
            });

            const response = await this.sqsClient.send(command);

            if (response.Messages && response.Messages.length > 0) {
                this.logger.log(`Received ${response.Messages.length} messages from SQS`);
                await this.processMessages(response.Messages);
            }

            // Schedule next poll immediately
            this.pollingTimeout = setTimeout(() => this.poll(), 100);
        } catch (error) {
            this.logger.error(`Error polling SQS: ${error.message}`, error.stack);

            // Retry after interval on error
            this.pollingTimeout = setTimeout(() => this.poll(), this.pollInterval);
        }
    }

    /**
     * Processes a batch of SQS messages.
     * Parses message body and delegates to delivery handler.
     *
     * @param messages - Array of SQS messages
     */
    private async processMessages(messages: Message[]): Promise<void> {
        const processPromises = messages.map((message) => this.processMessage(message));
        await Promise.all(processPromises);
    }

    /**
     * Processes a single SQS message.
     * Emits event for delivery service to handle actual delivery.
     *
     * @param message - SQS message
     */
    private async processMessage(message: Message): Promise<void> {
        try {
            if (!message.Body) {
                this.logger.warn('Received message with no body');
                return;
            }

            const notificationMessage: SqsNotificationMessage = JSON.parse(message.Body);

            this.logger.debug(`Processing notification: ${notificationMessage.notificationId}`, {
                userId: notificationMessage.userId,
                type: notificationMessage.type,
            });

            // Emit event for NotificationDeliveryService to handle
            this.eventEmitter.emit('notification.deliver', notificationMessage);

            // Delete message from queue after successful processing
            await this.deleteMessage(message.ReceiptHandle!);

            this.logger.log(`Message processed and deleted: ${notificationMessage.notificationId}`);
        } catch (error) {
            this.logger.error(`Error processing message: ${error.message}`, {
                messageId: message.MessageId,
                error: error.stack,
            });

            // Message will return to queue due to visibility timeout
            // After max retries, it goes to DLQ automatically
        }
    }

    /**
     * Deletes a message from the SQS queue after successful processing.
     *
     * @param receiptHandle - Receipt handle of the message to delete
     */
    private async deleteMessage(receiptHandle: string): Promise<void> {
        try {
            const command = new DeleteMessageCommand({
                QueueUrl: this.queueUrl,
                ReceiptHandle: receiptHandle,
            });

            await this.sqsClient.send(command);
        } catch (error) {
            this.logger.error(`Failed to delete message from SQS: ${error.message}`, error.stack);
        }
    }

    /**
     * Gets the current processing status of the consumer.
     *
     * @returns Object containing consumer status
     */
    getStatus(): { isRunning: boolean; queueUrl: string } {
        return {
            isRunning: this.isRunning,
            queueUrl: this.queueUrl,
        };
    }
}


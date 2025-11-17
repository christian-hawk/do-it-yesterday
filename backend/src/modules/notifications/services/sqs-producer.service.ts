import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { ConfigKey } from '@qc/core/enums';
import { SqsNotificationMessage } from '../interfaces';
import * as crypto from 'crypto';

@Injectable()
export class SqsProducerService {
    private readonly logger = new Logger(SqsProducerService.name);
    private readonly sqsClient: SQSClient;
    private readonly queueUrl: string;

    constructor(private readonly configService: ConfigService) {
        const accessKeyId = this.configService.get<string>(ConfigKey.AWS_ACCESS_KEY_ID);
        const secretAccessKey = this.configService.get<string>(ConfigKey.AWS_SECRET_ACCESS_KEY);
        const sessionToken = this.configService.get<string>(ConfigKey.AWS_SESSION_TOKEN);

        this.queueUrl = this.configService.get<string>(ConfigKey.AWS_SQS_NOTIFICATION_QUEUE_URL) || '';

        if (!this.queueUrl) {
            this.logger.warn('SQS Queue URL not configured. Notifications will not be queued.');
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

        this.logger.log(`SQS Producer initialized successfully for region: ${region}`);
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
     * Publishes a notification message to the SQS FIFO queue.
     * Uses userId as messageGroupId to ensure ordered processing per user.
     * Generates deduplication ID based on notification content.
     *
     * @param notificationId - UUID of the created notification
     * @param userId - UUID of the target user
     * @param type - Notification type
     * @param category - Notification category
     * @param priority - Notification priority for processing order
     * @returns Promise<void>
     * @throws {InternalServerErrorException} When SQS publish fails after retries
     */
    async publishNotification(
        notificationId: string,
        userId: string,
        type: string,
        category: string,
        priority: string,
    ): Promise<void> {
        if (!this.queueUrl || !this.sqsClient) {
            this.logger.warn('SQS not configured, skipping message publish');
            return;
        }

        const message: SqsNotificationMessage = {
            notificationId,
            userId,
            type,
            category,
            priority,
            timestamp: new Date().toISOString(),
        };

        // Generate deduplication ID (hash of notification ID + timestamp)
        const deduplicationId = crypto
            .createHash('sha256')
            .update(`${notificationId}-${message.timestamp}`)
            .digest('hex')
            .substring(0, 128);

        try {
            const command = new SendMessageCommand({
                QueueUrl: this.queueUrl,
                MessageBody: JSON.stringify(message),
                MessageGroupId: userId, // Ensures FIFO ordering per user
                MessageDeduplicationId: deduplicationId,
                MessageAttributes: {
                    priority: {
                        DataType: 'String',
                        StringValue: priority,
                    },
                    category: {
                        DataType: 'String',
                        StringValue: category,
                    },
                },
            });

            const response = await this.sqsClient.send(command);

            this.logger.log(`Message published to SQS: ${response.MessageId}`, {
                notificationId,
                userId,
                type,
                priority,
            });
        } catch (error) {
            this.logger.error(`Failed to publish message to SQS: ${error.message}`, {
                notificationId,
                userId,
                error: error.stack,
            });
            throw new InternalServerErrorException('Failed to queue notification for delivery');
        }
    }

    /**
     * Publishes multiple notifications in batch (optimization for bulk operations).
     *
     * @param messages - Array of notification messages to publish
     * @returns Promise<void>
     */
    async publishBatch(
        messages: Array<{
            notificationId: string;
            userId: string;
            type: string;
            category: string;
            priority: string;
        }>,
    ): Promise<void> {
        const publishPromises = messages.map((msg) =>
            this.publishNotification(msg.notificationId, msg.userId, msg.type, msg.category, msg.priority),
        );

        await Promise.all(publishPromises);
    }
}


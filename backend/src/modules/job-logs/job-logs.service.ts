import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CloudWatchLogsClient, FilterLogEventsCommand } from '@aws-sdk/client-cloudwatch-logs';
import { SFNClient, DescribeExecutionCommand, GetExecutionHistoryCommand } from '@aws-sdk/client-sfn';

export interface JobLogs {
    stepFunctionsHistory: StepFunctionEvent[];
    lambdaLogs: LambdaLogEvent[];
    summary: LogSummary;
}

export interface StepFunctionEvent {
    timestamp: string;
    type: string;
    stateEnteredEventDetails?: any;
    stateExitedEventDetails?: any;
    lambdaFunctionScheduledEventDetails?: any;
    lambdaFunctionSucceededEventDetails?: any;
    lambdaFunctionFailedEventDetails?: any;
    executionFailedEventDetails?: any;
    executionSucceededEventDetails?: any;
}

export interface LambdaLogEvent {
    timestamp: string;
    message: string;
    logStreamName: string;
}

export interface LogSummary {
    executionStatus: string;
    startTime: string | null;
    endTime: string | null;
    duration: number | null;
    stateTransitions: number;
    logEventsCount: number;
}

@Injectable()
export class JobLogsService {
    private readonly logger = new Logger(JobLogsService.name);
    private sfnClient: SFNClient;
    private logsClient: CloudWatchLogsClient;

    constructor(private readonly configService: ConfigService) {
        const region = this.configService.get('AWS_REGION', 'eu-central-1');
        const endpoint = this.configService.get('AWS_ENDPOINT_URL');

        // Only use explicit credentials for local development (LocalStack)
        // In production/dev, use ECS task role credentials automatically
        const awsConfig: any = {
            region,
            endpoint,
        };

        if (endpoint) {
            // LocalStack requires explicit credentials
            awsConfig.credentials = {
                accessKeyId: this.configService.get('AWS_ACCESS_KEY_ID', 'test'),
                secretAccessKey: this.configService.get('AWS_SECRET_ACCESS_KEY', 'test'),
            };
        }

        this.sfnClient = new SFNClient(awsConfig);
        this.logsClient = new CloudWatchLogsClient(awsConfig);

        this.logger.log(`CloudWatch Logs client initialized: region=${region}, endpoint=${endpoint || 'default'}, usingExplicitCredentials=${!!endpoint}`);
    }

    /**
     * Get comprehensive logs for a job
     */
    async getJobLogs(mlJobId: string, entityType: 'CIR' | 'MPD'): Promise<JobLogs> {
        try {
            // Construct execution ARN
            const executionArn = this.getExecutionArn(mlJobId);

            this.logger.log(`Fetching logs for job ${mlJobId} (${entityType})`);

            // Fetch Step Functions history and Lambda logs in parallel
            const [stepFunctionsHistory, lambdaLogs] = await Promise.all([
                this.getStepFunctionsHistory(executionArn),
                this.getLambdaLogs(mlJobId),
            ]);

            // Calculate summary
            const summary = this.calculateSummary(stepFunctionsHistory, lambdaLogs);

            return {
                stepFunctionsHistory,
                lambdaLogs,
                summary,
            };
        } catch (error) {
            this.logger.error(`Error fetching logs for job ${mlJobId}: ${error.message}`, error.stack);

            // Return empty logs structure if fetching fails
            return {
                stepFunctionsHistory: [],
                lambdaLogs: [{
                    timestamp: new Date().toISOString(),
                    message: `Error fetching logs: ${error.message}`,
                    logStreamName: 'error',
                }],
                summary: {
                    executionStatus: 'UNKNOWN',
                    startTime: null,
                    endTime: null,
                    duration: null,
                    stateTransitions: 0,
                    logEventsCount: 0,
                },
            };
        }
    }

    /**
     * Get Step Functions execution history
     */
    private async getStepFunctionsHistory(executionArn: string): Promise<StepFunctionEvent[]> {
        try {
            const command = new GetExecutionHistoryCommand({
                executionArn,
                maxResults: 100,
                reverseOrder: false,
            });

            const response = await this.sfnClient.send(command);

            return (response.events || []).map((event) => ({
                timestamp: event.timestamp?.toISOString() || new Date().toISOString(),
                type: event.type || 'Unknown',
                stateEnteredEventDetails: event.stateEnteredEventDetails,
                stateExitedEventDetails: event.stateExitedEventDetails,
                lambdaFunctionScheduledEventDetails: event.lambdaFunctionScheduledEventDetails,
                lambdaFunctionSucceededEventDetails: event.lambdaFunctionSucceededEventDetails,
                lambdaFunctionFailedEventDetails: event.lambdaFunctionFailedEventDetails,
                executionFailedEventDetails: event.executionFailedEventDetails,
                executionSucceededEventDetails: event.executionSucceededEventDetails,
            }));
        } catch (error) {
            this.logger.warn(`Could not fetch Step Functions history: ${error.message}`);
            return [];
        }
    }

    /**
     * Get Lambda CloudWatch logs from multiple log groups
     */
    private async getLambdaLogs(mlJobId: string): Promise<LambdaLogEvent[]> {
        // Get log group names from environment (comma-separated)
        const logGroupNamesString = this.configService.get<string>(
            'LAMBDA_LOG_GROUP_NAMES',
            '/aws/lambda/ocr-handler'
        );
        const logGroupNames = logGroupNamesString.split(',').map(name => name.trim());

        this.logger.log(`Fetching Lambda logs from ${logGroupNames.length} log groups for job ${mlJobId}`);

        // Query all log groups in parallel
        const logPromises = logGroupNames.map(async (logGroupName) => {
            try {
                // Use 24 hours instead of 7 days to reduce log stream search scope
                const startTime = Date.now() - 24 * 60 * 60 * 1000;
                // Try filter pattern without spaces - SDK might be whitespace-sensitive
                const filterPattern = `{$.jobId="${mlJobId}"}`;

                const command = new FilterLogEventsCommand({
                    logGroupName,
                    filterPattern, // JSON filter pattern for structured logs
                    limit: 1000,
                    startTime, // Last 7 days
                });

                this.logger.debug(`Searching ${logGroupName} with filter: ${filterPattern}, startTime: ${new Date(startTime).toISOString()}`);

                const response = await this.logsClient.send(command);

                // Debug: Log raw response details
                this.logger.debug(`CloudWatch response for ${logGroupName}: events=${response.events?.length || 0}, searchedLogStreams=${response.searchedLogStreams?.length || 0}, nextToken=${!!response.nextToken}`);
                if ((response.events?.length || 0) === 0 && (response.searchedLogStreams?.length || 0) > 0) {
                    this.logger.warn(`Log group ${logGroupName} has ${response.searchedLogStreams?.length} streams but 0 matching events`);
                }

                // Debug: If no events found with filter, try without filter to verify SDK can read logs
                if ((response.events?.length || 0) === 0) {
                    this.logger.debug(`Testing ${logGroupName} without filter to verify SDK access...`);
                    const testCommand = new FilterLogEventsCommand({
                        logGroupName,
                        limit: 5,
                        startTime,
                    });
                    const testResponse = await this.logsClient.send(testCommand);
                    this.logger.debug(`Test query (no filter): found ${testResponse.events?.length || 0} events in ${logGroupName}`);
                    if ((testResponse.events?.length || 0) > 0) {
                        this.logger.warn(`Found logs without filter but not with filter - filter pattern may be incorrect or logs not in expected JSON format`);
                        // Log a sample event to see the format
                        const sampleEvent = testResponse.events?.[0];
                        if (sampleEvent) {
                            this.logger.debug(`Sample log event from ${logGroupName}: ${sampleEvent.message?.substring(0, 200)}`);
                        }
                    }
                }

                this.logger.log(`Found ${response.events?.length || 0} events in ${logGroupName}`);

                return (response.events || [])
                    .filter((event) => {
                        const message = event.message || '';
                        // Filter out Lambda runtime logs (START/END/REPORT/INIT)
                        if (message.startsWith('START RequestId:')) return false;
                        if (message.startsWith('END RequestId:')) return false;
                        if (message.startsWith('REPORT RequestId:')) return false;
                        if (message.startsWith('INIT_START')) return false;
                        // CloudWatch filter pattern already filtered by job ID, so we don't need to check again
                        return true;
                    })
                    .map((event) => ({
                        timestamp: event.timestamp ? new Date(event.timestamp).toISOString() : new Date().toISOString(),
                        message: event.message || '',
                        logStreamName: event.logStreamName || 'unknown',
                    }));
            } catch (error) {
                this.logger.warn(`Could not fetch logs from ${logGroupName}: ${error.message}`);
                return [];
            }
        });

        try {
            const allLogsArrays = await Promise.all(logPromises);
            const allLogs = allLogsArrays.flat();

            // Sort by timestamp
            allLogs.sort((a, b) => {
                return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
            });

            if (allLogs.length === 0) {
                return [{
                    timestamp: new Date().toISOString(),
                    message: `No Lambda logs found in CloudWatch.\n\nSearched log groups:\n${logGroupNames.map(g => `  - ${g}`).join('\n')}\n\nPossible reasons:\n1. Job hasn't executed yet\n2. Lambda functions don't log the job ID\n3. Logs haven't been ingested yet (can take 1-2 minutes)`,
                    logStreamName: 'info',
                }];
            }

            this.logger.log(`Total Lambda logs found: ${allLogs.length}`);
            return allLogs;
        } catch (error) {
            this.logger.error(`Error fetching Lambda logs: ${error.message}`);
            return [{
                timestamp: new Date().toISOString(),
                message: `Error fetching Lambda logs: ${error.message}`,
                logStreamName: 'error',
            }];
        }
    }

    /**
     * Calculate summary from events
     */
    private calculateSummary(
        stepFunctionsHistory: StepFunctionEvent[],
        lambdaLogs: LambdaLogEvent[],
    ): LogSummary {
        let executionStatus = 'UNKNOWN';
        let startTime: string | null = null;
        let endTime: string | null = null;

        // Find execution started and completed events
        const startedEvent = stepFunctionsHistory.find((e) => e.type === 'ExecutionStarted');
        const succeededEvent = stepFunctionsHistory.find((e) => e.type === 'ExecutionSucceeded');
        const failedEvent = stepFunctionsHistory.find((e) => e.type === 'ExecutionFailed');
        const abortedEvent = stepFunctionsHistory.find((e) => e.type === 'ExecutionAborted');

        if (startedEvent) {
            startTime = startedEvent.timestamp;
        }

        if (succeededEvent) {
            executionStatus = 'SUCCEEDED';
            endTime = succeededEvent.timestamp;
        } else if (failedEvent) {
            executionStatus = 'FAILED';
            endTime = failedEvent.timestamp;
        } else if (abortedEvent) {
            executionStatus = 'ABORTED';
            endTime = abortedEvent.timestamp;
        } else if (stepFunctionsHistory.length > 0) {
            executionStatus = 'RUNNING';
        }

        // Calculate duration
        let duration: number | null = null;
        if (startTime && endTime) {
            duration = Math.round((new Date(endTime).getTime() - new Date(startTime).getTime()) / 1000);
        }

        return {
            executionStatus,
            startTime,
            endTime,
            duration,
            stateTransitions: stepFunctionsHistory.filter((e) => e.type?.endsWith('StateEntered')).length,
            logEventsCount: lambdaLogs.length,
        };
    }

    /**
     * Get execution ARN from job ID
     */
    private getExecutionArn(mlJobId: string): string {
        // Get state machine ARN from config (e.g., arn:aws:states:eu-central-1:123456789:stateMachine:dev-qc-ocr-llm-sfn)
        const stateMachineArn = this.configService.get<string>(
            'EXTRACTION_STATE_MACHINE_ARN',
            'arn:aws:states:eu-central-1:000000000000:stateMachine:ocr-llm-pipeline' // LocalStack default
        );

        // Replace 'stateMachine' with 'execution' and append job ID
        const executionArn = stateMachineArn.replace(':stateMachine:', ':execution:') + `:${mlJobId}`;

        return executionArn;
    }
}

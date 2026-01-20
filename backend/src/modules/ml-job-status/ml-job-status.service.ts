import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SFNClient, DescribeExecutionCommand } from '@aws-sdk/client-sfn';
import { CirDocumentEntity } from '@qc/modules/client-information-records/entities/cir-document.entity';
import { ApprovedCarrierDocumentEntity } from '@qc/modules/client-information-records/entities/approved-carrier-document.entity';
import { MpdDocumentEntity } from '@qc/modules/products/entities/mpd-document.entity';

export interface MLJobStatusResponse {
    jobId: string;
    status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'REJECTED' | 'CANCELLED';
    confidence?: number;
    errorMessage?: string;
    rejectionReason?: string;
    validationResult?: {
        validation_status: 'VALID' | 'LOW_CONFIDENCE';
        errors?: any[];
    };
    ocrProcessingTimeSeconds?: number;
    llmProcessingTimeSeconds?: number;
}

export interface DocumentWithJobStatus {
    documentId: string;
    entityId: string;
    entityName: string;
    filename: string;
    mlJobId: string;
    mlJobStatus: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'REJECTED' | 'CANCELLED';
    mlProcessingStartedAt: Date;
    confidence?: number;
    processingDurationSeconds?: number;
}

@Injectable()
export class MLJobStatusService {
    private readonly logger = new Logger(MLJobStatusService.name);
    private mlEndpoint: string;
    private sfnClient: SFNClient;
    private statusCache = new Map<string, { data: MLJobStatusResponse; timestamp: number }>();
    private readonly CACHE_TTL = 10000; // 10 seconds

    constructor(
        private readonly configService: ConfigService,
        private readonly httpService: HttpService,
        @InjectRepository(CirDocumentEntity)
        private readonly cirDocumentsRepository: Repository<CirDocumentEntity>,
        @InjectRepository(ApprovedCarrierDocumentEntity)
        private readonly approvedCarrierDocumentsRepository: Repository<ApprovedCarrierDocumentEntity>,
        @InjectRepository(MpdDocumentEntity)
        private readonly mpdDocumentsRepository: Repository<MpdDocumentEntity>,
    ) {
        const mlEndpoint = this.configService.get<string>('ML_PIPELINE_ENDPOINT');
        if (!mlEndpoint) {
            throw new Error('ML_PIPELINE_ENDPOINT environment variable is required');
        }
        this.mlEndpoint = mlEndpoint;

        // Initialize Step Functions client
        this.sfnClient = new SFNClient({
            region: this.configService.get('AWS_REGION', 'eu-central-1'),
            endpoint: this.configService.get('AWS_ENDPOINT_URL'),
            credentials: {
                accessKeyId: this.configService.get('AWS_ACCESS_KEY_ID', 'test'),
                secretAccessKey: this.configService.get('AWS_SECRET_ACCESS_KEY', 'test'),
            },
        });
    }

    /**
     * Poll ML pipeline API for job status
     */
    async getJobStatus(jobId: string): Promise<MLJobStatusResponse> {
        // Check cache first
        const cached = this.statusCache.get(jobId);
        if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
            this.logger.debug(`Returning cached status for job ${jobId}`);
            return cached.data;
        }

        try {
            this.logger.log(`Fetching job status from ML pipeline: ${jobId}`);
            const url = `${this.mlEndpoint}/jobs/${jobId}`;

            const response = await firstValueFrom(
                this.httpService.get<MLJobStatusResponse>(url, {
                    timeout: 5000, // 5 second timeout
                }),
            );

            // Cache the response
            this.statusCache.set(jobId, {
                data: response.data,
                timestamp: Date.now(),
            });

            return response.data;
        } catch (error) {
            this.logger.error(`Failed to fetch job status for ${jobId}: ${error.message}`, error.stack);

            // Return last cached value if available
            if (cached) {
                this.logger.warn(`Returning stale cached status for job ${jobId}`);
                return cached.data;
            }

            // Return a default status if no cache available
            return {
                jobId,
                status: 'PENDING',
                errorMessage: 'Failed to fetch status from ML pipeline',
            };
        }
    }

    /**
     * Update document with latest job status
     */
    async syncJobStatus(documentId: string, entityType: 'CIR' | 'MPD' | 'APPROVED_CARRIER'): Promise<void> {
        const repository =
            entityType === 'CIR'
                ? this.cirDocumentsRepository
                : entityType === 'APPROVED_CARRIER'
                    ? this.approvedCarrierDocumentsRepository
                    : this.mpdDocumentsRepository;

        const doc = await repository.findOne({ where: { id: documentId } as any });
        if (!doc || !doc.mlJobId) {
            this.logger.warn(`Document ${documentId} not found or has no ML job ID`);
            return;
        }

        try {
            const jobStatus = await this.getJobStatus(doc.mlJobId);

            const updateData: any = {
                mlJobStatus: jobStatus.status,
            };

            // Update completion timestamp if status changed to terminal state
            if (['COMPLETED', 'FAILED', 'REJECTED'].includes(jobStatus.status) && !doc.mlProcessingCompletedAt) {
                updateData.mlProcessingCompletedAt = new Date();
            }

            // Update confidence if available
            if (jobStatus.confidence !== undefined) {
                updateData.confidence = jobStatus.confidence / 100; // Convert to decimal
            }

            // Update validation status if available
            if (jobStatus.validationResult?.validation_status) {
                updateData.mlValidationStatus = jobStatus.validationResult.validation_status;
            }

            // Update error message if failed
            if (jobStatus.errorMessage || jobStatus.rejectionReason) {
                updateData.mlErrorMessage = jobStatus.errorMessage || jobStatus.rejectionReason;
            }

            await repository.update({ id: documentId } as any, updateData);

            this.logger.log(`Updated document ${documentId} with job status: ${jobStatus.status}`);
        } catch (error) {
            this.logger.error(`Failed to sync job status for document ${documentId}: ${error.message}`, error.stack);
        }
    }

    /**
     * Check Step Functions execution status directly from AWS
     */
    private async getStepFunctionsStatus(mlJobId: string): Promise<'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'ABORTED' | null> {
        try {
            const region = this.configService.get('AWS_REGION', 'eu-central-1');
            const executionArn = `arn:aws:states:${region}:000000000000:execution:ocr-llm-pipeline:${mlJobId}`;

            const command = new DescribeExecutionCommand({
                executionArn,
            });

            const response = await this.sfnClient.send(command);

            // Map AWS status to our status
            switch (response.status) {
                case 'RUNNING':
                    return 'RUNNING';
                case 'SUCCEEDED':
                    return 'SUCCEEDED';
                case 'FAILED':
                    return 'FAILED';
                case 'ABORTED':
                    return 'ABORTED';
                default:
                    return 'PENDING';
            }
        } catch (error) {
            this.logger.debug(`Could not get Step Functions status for ${mlJobId}: ${error.message}`);
            return null;
        }
    }

    /**
     * Sync status from Step Functions for in-process documents
     */
    private async syncStatusFromStepFunctions(documentId: string, mlJobId: string, entityType: 'CIR' | 'MPD' | 'APPROVED_CARRIER'): Promise<void> {
        const sfnStatus = await this.getStepFunctionsStatus(mlJobId);

        if (!sfnStatus) {
            return; // Couldn't get status, skip update
        }

        const repository =
            entityType === 'CIR'
                ? this.cirDocumentsRepository
                : entityType === 'APPROVED_CARRIER'
                    ? this.approvedCarrierDocumentsRepository
                    : this.mpdDocumentsRepository;

        const updateData: any = {};

        // Update status if it changed
        if (sfnStatus === 'RUNNING') {
            updateData.mlJobStatus = 'RUNNING';
        } else if (sfnStatus === 'SUCCEEDED') {
            updateData.mlJobStatus = 'COMPLETED';
            if (!updateData.mlProcessingCompletedAt) {
                updateData.mlProcessingCompletedAt = new Date();
            }
        } else if (sfnStatus === 'FAILED' || sfnStatus === 'ABORTED') {
            updateData.mlJobStatus = 'FAILED';
            if (!updateData.mlProcessingCompletedAt) {
                updateData.mlProcessingCompletedAt = new Date();
            }
        }

        if (Object.keys(updateData).length > 0) {
            await repository.update({ id: documentId } as any, updateData);
            this.logger.log(`Updated document ${documentId} status to ${updateData.mlJobStatus} from Step Functions`);
        }
    }

    /**
     * Get all documents with in-process jobs (with real-time status sync)
     */
    async getInProcessDocuments(entityType: 'CIR' | 'MPD' | 'APPROVED_CARRIER'): Promise<DocumentWithJobStatus[]> {
        try {
            let documents: any[];

            if (entityType === 'CIR') {
                documents = await this.cirDocumentsRepository
                    .createQueryBuilder('doc')
                    .leftJoinAndSelect('doc.clientInformationRecord', 'cir')
                    .where('doc.mlJobStatus IN (:...statuses)', {
                        statuses: ['PENDING', 'RUNNING'],
                    })
                    .andWhere('doc.mlJobId IS NOT NULL')
                    .getMany();
            } else if (entityType === 'APPROVED_CARRIER') {
                documents = await this.approvedCarrierDocumentsRepository
                    .createQueryBuilder('doc')
                    .leftJoinAndSelect('doc.clientInformationRecord', 'cir')
                    .where('doc.mlJobStatus IN (:...statuses)', {
                        statuses: ['PENDING', 'RUNNING'],
                    })
                    .andWhere('doc.mlJobId IS NOT NULL')
                    .getMany();
            } else {
                documents = await this.mpdDocumentsRepository
                    .createQueryBuilder('doc')
                    .where('doc.mlJobStatus IN (:...statuses)', {
                        statuses: ['PENDING', 'RUNNING'],
                    })
                    .andWhere('doc.mlJobId IS NOT NULL')
                    .getMany();
            }

            // Sync status from Step Functions for each document
            await Promise.all(
                documents.map((doc) =>
                    this.syncStatusFromStepFunctions(doc.id, doc.mlJobId, entityType)
                )
            );

            // Refetch documents to get updated statuses
            if (entityType === 'CIR') {
                documents = await this.cirDocumentsRepository
                    .createQueryBuilder('doc')
                    .leftJoinAndSelect('doc.clientInformationRecord', 'cir')
                    .where('doc.mlJobStatus IN (:...statuses)', {
                        statuses: ['PENDING', 'RUNNING'],
                    })
                    .andWhere('doc.mlJobId IS NOT NULL')
                    .getMany();

                return documents.map((doc) => this.mapCirDocumentToJobStatus(doc));
            } else if (entityType === 'APPROVED_CARRIER') {
                documents = await this.approvedCarrierDocumentsRepository
                    .createQueryBuilder('doc')
                    .leftJoinAndSelect('doc.clientInformationRecord', 'cir')
                    .where('doc.mlJobStatus IN (:...statuses)', {
                        statuses: ['PENDING', 'RUNNING'],
                    })
                    .andWhere('doc.mlJobId IS NOT NULL')
                    .getMany();

                return documents.map((doc) => this.mapApprovedCarrierDocumentToJobStatus(doc));
            } else {
                documents = await this.mpdDocumentsRepository
                    .createQueryBuilder('doc')
                    .where('doc.mlJobStatus IN (:...statuses)', {
                        statuses: ['PENDING', 'RUNNING'],
                    })
                    .andWhere('doc.mlJobId IS NOT NULL')
                    .getMany();

                return documents.map((doc) => this.mapMpdDocumentToJobStatus(doc));
            }
        } catch (error) {
            this.logger.error(`Failed to get in-process documents for ${entityType}: ${error.message}`, error.stack);
            return [];
        }
    }

    /**
     * Sync all in-process documents
     */
    async syncAllInProcessDocuments(entityType: 'CIR' | 'MPD' | 'APPROVED_CARRIER'): Promise<DocumentWithJobStatus[]> {
        // Just call getInProcessDocuments which now syncs automatically
        return this.getInProcessDocuments(entityType);
    }

    /**
     * Map CIR document to job status DTO
     */
    private mapCirDocumentToJobStatus(doc: CirDocumentEntity): DocumentWithJobStatus {
        const processingDuration =
            doc.mlProcessingStartedAt && doc.mlProcessingCompletedAt
                ? Math.floor(
                    (doc.mlProcessingCompletedAt.getTime() - doc.mlProcessingStartedAt.getTime()) / 1000,
                )
                : doc.mlProcessingStartedAt
                    ? Math.floor((Date.now() - doc.mlProcessingStartedAt.getTime()) / 1000)
                    : undefined;

        return {
            documentId: doc.id,
            entityId: doc.clientInformationRecordId || '',
            entityName: (doc.clientInformationRecord as any)?.documentNumber || 'Unknown',
            filename: doc.filename,
            mlJobId: doc.mlJobId!,
            mlJobStatus: doc.mlJobStatus!,
            mlProcessingStartedAt: doc.mlProcessingStartedAt!,
            confidence: doc.confidence ? doc.confidence * 100 : undefined,
            processingDurationSeconds: processingDuration,
        };
    }

    /**
     * Map MPD document to job status DTO
     */
    private mapMpdDocumentToJobStatus(doc: MpdDocumentEntity): DocumentWithJobStatus {
        const processingDuration =
            doc.mlProcessingStartedAt && doc.mlProcessingCompletedAt
                ? Math.floor(
                    (doc.mlProcessingCompletedAt.getTime() - doc.mlProcessingStartedAt.getTime()) / 1000,
                )
                : doc.mlProcessingStartedAt
                    ? Math.floor((Date.now() - doc.mlProcessingStartedAt.getTime()) / 1000)
                    : undefined;

        return {
            documentId: doc.id,
            entityId: '', // MPD documents don't have a direct entity ID
            entityName: 'Master Product Database',
            filename: doc.filename,
            mlJobId: doc.mlJobId!,
            mlJobStatus: doc.mlJobStatus!,
            mlProcessingStartedAt: doc.mlProcessingStartedAt!,
            confidence: doc.confidence ? doc.confidence * 100 : undefined,
            processingDurationSeconds: processingDuration,
        };
    }

    /**
     * Map Approved Carrier document to job status DTO
     */
    private mapApprovedCarrierDocumentToJobStatus(doc: ApprovedCarrierDocumentEntity): DocumentWithJobStatus {
        const processingDuration =
            doc.mlProcessingStartedAt && doc.mlProcessingCompletedAt
                ? Math.floor(
                    (doc.mlProcessingCompletedAt.getTime() - doc.mlProcessingStartedAt.getTime()) / 1000,
                )
                : doc.mlProcessingStartedAt
                    ? Math.floor((Date.now() - doc.mlProcessingStartedAt.getTime()) / 1000)
                    : undefined;

        return {
            documentId: doc.id,
            entityId: doc.clientInformationRecordId || '',
            entityName: (doc.clientInformationRecord as any)?.documentNumber || 'Unknown',
            filename: doc.filename,
            mlJobId: doc.mlJobId!,
            mlJobStatus: doc.mlJobStatus!,
            mlProcessingStartedAt: doc.mlProcessingStartedAt!,
            confidence: doc.confidence ? doc.confidence * 100 : undefined,
            processingDurationSeconds: processingDuration,
        };
    }
}

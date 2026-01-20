import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CirDocumentEntity } from '@qc/modules/client-information-records/entities/cir-document.entity';
import { ApprovedCarrierDocumentEntity } from '@qc/modules/client-information-records/entities/approved-carrier-document.entity';
import { MpdDocumentEntity } from '@qc/modules/products/entities/mpd-document.entity';
import { FinishedProductSpecificationDocumentEntity } from '@qc/modules/products/entities/finished-product-specification-document.entity';
import { NotificationService } from '@qc/modules/notifications/services';
import { NotificationCategory, NotificationPriority, NotificationType } from '@qc/modules/notifications/enums';

export interface MLJobStatusResponse {
    jobId: string;
    status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'REJECTED';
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
    mlJobStatus: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'REJECTED';
    mlProcessingStartedAt: Date;
    confidence?: number;
    processingDurationSeconds?: number;
}

@Injectable()
export class MLJobStatusService {
    private readonly logger = new Logger(MLJobStatusService.name);
    private mlEndpoint: string;
    private statusCache = new Map<string, { data: MLJobStatusResponse; timestamp: number }>();
    private readonly CACHE_TTL = 10000; // 10 seconds
    private stalledNotificationCache = new Map<string, number>();
    private readonly STALLED_NOTIFICATION_TTL = 60 * 60 * 1000; // 1 hour

    constructor(
        private readonly configService: ConfigService,
        private readonly httpService: HttpService,
        private readonly notificationService: NotificationService,
        @InjectRepository(CirDocumentEntity)
        private readonly cirDocumentsRepository: Repository<CirDocumentEntity>,
        @InjectRepository(ApprovedCarrierDocumentEntity)
        private readonly approvedCarrierDocumentsRepository: Repository<ApprovedCarrierDocumentEntity>,
        @InjectRepository(MpdDocumentEntity)
        private readonly mpdDocumentsRepository: Repository<MpdDocumentEntity>,
        @InjectRepository(FinishedProductSpecificationDocumentEntity)
        private readonly finishedProductSpecificationDocumentsRepository: Repository<FinishedProductSpecificationDocumentEntity>,
    ) {
        const mlEndpoint = this.configService.get<string>('ML_PIPELINE_ENDPOINT');
        if (!mlEndpoint) {
            throw new Error('ML_PIPELINE_ENDPOINT environment variable is required');
        }
        this.mlEndpoint = mlEndpoint;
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
            const base = this.mlEndpoint.replace(/\/+$/, '');
            const url = base.endsWith('/jobs') ? `${base}/${jobId}` : `${base}/jobs/${jobId}`;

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
    async syncJobStatus(
        documentId: string,
        entityType: 'CIR' | 'MPD' | 'APPROVED_CARRIER' | 'FINISHED_PRODUCT_SPECIFICATION',
        userId?: string,
    ): Promise<void> {
        const repository =
            entityType === 'CIR'
                ? this.cirDocumentsRepository
                : entityType === 'APPROVED_CARRIER'
                    ? this.approvedCarrierDocumentsRepository
                    : entityType === 'FINISHED_PRODUCT_SPECIFICATION'
                        ? this.finishedProductSpecificationDocumentsRepository
                        : this.mpdDocumentsRepository;

        const doc = await repository.findOne({ where: { id: documentId } as any });
        if (!doc || !doc.mlJobId) {
            this.logger.warn(`Document ${documentId} not found or has no ML job ID`);
            return;
        }

        const previousStatus = doc.mlJobStatus;
        const hadCompletedAt = Boolean((doc as any).mlProcessingCompletedAt);
        const startedAt = (doc as any).mlProcessingStartedAt ? new Date((doc as any).mlProcessingStartedAt) : null;
        const targetUserId: string | undefined = (doc as any).uploadedBy || userId;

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

            if (
                targetUserId &&
                !hadCompletedAt &&
                startedAt &&
                (jobStatus.status === 'PENDING' || jobStatus.status === 'RUNNING') &&
                Date.now() - startedAt.getTime() > 60 * 60 * 1000
            ) {
                const lastSentAt = this.stalledNotificationCache.get(documentId);
                if (!lastSentAt || Date.now() - lastSentAt > this.STALLED_NOTIFICATION_TTL) {
                    this.stalledNotificationCache.set(documentId, Date.now());
                    await this.createStalledMlNotification(targetUserId, entityType, {
                        documentId,
                        filename: (doc as any).filename,
                        entityId:
                            entityType === 'CIR' || entityType === 'APPROVED_CARRIER'
                                ? (doc as any).clientInformationRecordId
                                : entityType === 'FINISHED_PRODUCT_SPECIFICATION'
                                    ? (doc as any).productId
                                    : null,
                        mlJobId: doc.mlJobId,
                        startedAt,
                    });
                }
            }

            if (
                targetUserId &&
                (jobStatus.status === 'COMPLETED' || jobStatus.status === 'FAILED' || jobStatus.status === 'REJECTED') &&
                !hadCompletedAt
            ) {
                const terminalStatus: 'COMPLETED' | 'FAILED' | 'REJECTED' = jobStatus.status;
                await this.createMlStatusNotification(targetUserId, entityType, {
                    documentId,
                    filename: (doc as any).filename,
                    entityId:
                        entityType === 'CIR' || entityType === 'APPROVED_CARRIER'
                            ? (doc as any).clientInformationRecordId
                            : entityType === 'FINISHED_PRODUCT_SPECIFICATION'
                                ? (doc as any).productId
                                : null,
                    mlJobId: doc.mlJobId,
                    previousStatus: previousStatus || null,
                    newStatus: terminalStatus,
                    confidence: jobStatus.confidence,
                    errorMessage: jobStatus.errorMessage || jobStatus.rejectionReason,
                });
            }
        } catch (error) {
            this.logger.error(`Failed to sync job status for document ${documentId}: ${error.message}`, error.stack);
        }
    }

    private async createStalledMlNotification(
        userId: string,
        entityType: 'CIR' | 'MPD' | 'APPROVED_CARRIER' | 'FINISHED_PRODUCT_SPECIFICATION',
        data: {
            documentId: string;
            filename?: string;
            entityId: string | null;
            mlJobId: string;
            startedAt: Date;
        },
    ): Promise<void> {
        const label =
            entityType === 'CIR'
                ? 'CIR'
                : entityType === 'MPD'
                    ? 'MPD'
                    : entityType === 'APPROVED_CARRIER'
                        ? 'Approved Carrier'
                        : 'Finished Product Specification';

        const filename = data.filename || 'Document';
        const minutes = Math.floor((Date.now() - data.startedAt.getTime()) / 60000);

        const actionUrl: string | undefined =
            entityType === 'CIR' && data.entityId
                ? `/clients/records/${data.entityId}`
                : entityType === 'FINISHED_PRODUCT_SPECIFICATION' && data.entityId
                    ? `/mpd/products/${data.entityId}?tab=specifications`
                    : entityType === 'MPD'
                        ? '/mpd/products'
                        : undefined;

        try {
            await this.notificationService.create({
                userId,
                type: NotificationType.DOCUMENT_PROCESSING_STALLED,
                category: NotificationCategory.DOCUMENT_WORKFLOW,
                priority: NotificationPriority.HIGH,
                title: `Document processing is taking longer than expected (${label})`,
                message: `${filename} • Running for ~${minutes} minutes • Please retry sync or re-upload if needed.`,
                metadata: {
                    entityType,
                    mlJobId: data.mlJobId,
                    documentId: data.documentId,
                    entityId: data.entityId,
                    startedAt: data.startedAt.toISOString(),
                },
                actionUrl,
                relatedEntityId: data.documentId,
                relatedEntityType: 'ml_document',
            });
        } catch (error) {
            this.logger.debug(
                `Skipping ML stalled notification (userId=${userId}): ${error?.message || error}`,
            );
        }
    }

    private async createMlStatusNotification(
        userId: string,
        entityType: 'CIR' | 'MPD' | 'APPROVED_CARRIER' | 'FINISHED_PRODUCT_SPECIFICATION',
        data: {
            documentId: string;
            filename?: string;
            entityId: string | null;
            mlJobId: string;
            previousStatus: string | null;
            newStatus: 'COMPLETED' | 'FAILED' | 'REJECTED';
            confidence?: number;
            errorMessage?: string;
        },
    ): Promise<void> {
        const label =
            entityType === 'CIR'
                ? 'CIR'
                : entityType === 'MPD'
                    ? 'MPD'
                    : entityType === 'APPROVED_CARRIER'
                        ? 'Approved Carrier'
                        : 'Finished Product Specification';

        const filename = data.filename || 'Document';

        const type =
            data.newStatus === 'COMPLETED'
                ? NotificationType.DOCUMENT_PROCESSING_COMPLETED
                : data.newStatus === 'FAILED'
                    ? NotificationType.DOCUMENT_PROCESSING_FAILED
                    : NotificationType.DOCUMENT_PROCESSING_REJECTED;

        const priority = data.newStatus === 'COMPLETED' ? NotificationPriority.NORMAL : NotificationPriority.HIGH;

        const title =
            data.newStatus === 'COMPLETED'
                ? `Document processing completed (${label})`
                : data.newStatus === 'FAILED'
                    ? `Document processing failed (${label})`
                    : `Document processing rejected (${label})`;

        const messageParts: string[] = [`${filename}`];
        if (data.newStatus === 'COMPLETED' && typeof data.confidence === 'number') {
            messageParts.push(`Confidence: ${Math.round(data.confidence)}%`);
        }
        if ((data.newStatus === 'FAILED' || data.newStatus === 'REJECTED') && data.errorMessage) {
            messageParts.push(`Reason: ${data.errorMessage}`);
        }

        const actionUrl: string | undefined =
            entityType === 'CIR' && data.entityId
                ? `/clients/records/${data.entityId}`
                : entityType === 'FINISHED_PRODUCT_SPECIFICATION' && data.entityId
                    ? `/mpd/products/${data.entityId}?tab=specifications`
                    : entityType === 'MPD'
                        ? '/mpd/products'
                        : undefined;

        try {
            await this.notificationService.create({
                userId,
                type,
                category: NotificationCategory.DOCUMENT_WORKFLOW,
                priority,
                title,
                message: messageParts.join(' • '),
                metadata: {
                    entityType,
                    mlJobId: data.mlJobId,
                    previousStatus: data.previousStatus,
                    newStatus: data.newStatus,
                    confidence: data.confidence,
                    errorMessage: data.errorMessage,
                    documentId: data.documentId,
                    entityId: data.entityId,
                },
                actionUrl,
                relatedEntityId: data.documentId,
                relatedEntityType: 'ml_document',
            });
        } catch (error) {
            // NotificationService.create can throw if blocked by user preferences.
            // We should not fail the sync endpoint in this case.
            this.logger.debug(
                `Skipping ML status notification (userId=${userId}, status=${data.newStatus}): ${error?.message || error}`,
            );
        }
    }

    /**
     * Get all documents with in-process jobs
     */
    async getInProcessDocuments(
        entityType: 'CIR' | 'MPD' | 'APPROVED_CARRIER' | 'FINISHED_PRODUCT_SPECIFICATION',
    ): Promise<DocumentWithJobStatus[]> {
        try {
            if (entityType === 'CIR') {
                const documents = await this.cirDocumentsRepository
                    .createQueryBuilder('doc')
                    .leftJoinAndSelect('doc.clientInformationRecord', 'cir')
                    .where('doc.mlJobStatus IN (:...statuses)', {
                        statuses: ['PENDING', 'RUNNING'],
                    })
                    .andWhere('doc.mlJobId IS NOT NULL')
                    .getMany();

                return documents.map((doc) => this.mapCirDocumentToJobStatus(doc));
            } else if (entityType === 'APPROVED_CARRIER') {
                const documents = await this.approvedCarrierDocumentsRepository
                    .createQueryBuilder('doc')
                    .leftJoinAndSelect('doc.clientInformationRecord', 'cir')
                    .where('doc.mlJobStatus IN (:...statuses)', {
                        statuses: ['PENDING', 'RUNNING'],
                    })
                    .andWhere('doc.mlJobId IS NOT NULL')
                    .getMany();

                return documents.map((doc) => this.mapApprovedCarrierDocumentToJobStatus(doc));
            } else if (entityType === 'FINISHED_PRODUCT_SPECIFICATION') {
                const documents = await this.finishedProductSpecificationDocumentsRepository
                    .createQueryBuilder('doc')
                    .where('doc.mlJobStatus IN (:...statuses)', {
                        statuses: ['PENDING', 'RUNNING'],
                    })
                    .andWhere('doc.mlJobId IS NOT NULL')
                    .getMany();

                return documents.map((doc) => this.mapFinishedProductSpecificationDocumentToJobStatus(doc));
            } else {
                const documents = await this.mpdDocumentsRepository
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
    async syncAllInProcessDocuments(
        entityType: 'CIR' | 'MPD' | 'APPROVED_CARRIER' | 'FINISHED_PRODUCT_SPECIFICATION',
        userId?: string,
    ): Promise<DocumentWithJobStatus[]> {
        const documents = await this.getInProcessDocuments(entityType);

        // Sync each document in parallel
        await Promise.all(documents.map((doc) => this.syncJobStatus(doc.documentId, entityType, userId)));

        // Return updated list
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

    private mapFinishedProductSpecificationDocumentToJobStatus(
        doc: FinishedProductSpecificationDocumentEntity,
    ): DocumentWithJobStatus {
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
            entityId: doc.productId || '',
            entityName: 'Finished Product Specification',
            filename: doc.filename,
            mlJobId: doc.mlJobId!,
            mlJobStatus: doc.mlJobStatus!,
            mlProcessingStartedAt: doc.mlProcessingStartedAt!,
            confidence: doc.confidence ? doc.confidence * 100 : undefined,
            processingDurationSeconds: processingDuration,
        };
    }
}

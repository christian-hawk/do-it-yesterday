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

    constructor(
        private readonly configService: ConfigService,
        private readonly httpService: HttpService,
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
    async syncJobStatus(
        documentId: string,
        entityType: 'CIR' | 'MPD' | 'APPROVED_CARRIER' | 'FINISHED_PRODUCT_SPECIFICATION',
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
    ): Promise<DocumentWithJobStatus[]> {
        const documents = await this.getInProcessDocuments(entityType);

        // Sync each document in parallel
        await Promise.all(documents.map((doc) => this.syncJobStatus(doc.documentId, entityType)));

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

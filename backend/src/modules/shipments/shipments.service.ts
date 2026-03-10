import { BadRequestException, Injectable, Logger, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Request } from 'express';
import { In, IsNull, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { ShipmentsRepository } from './repositories/shipments.repository';
import { LotsRepository } from './repositories/lots.repository';
import { ShipmentDocumentsRepository } from './repositories/shipment-documents.repository';
import { ContactEntity, EntityContactEntity } from '@qc/modules/contacts/entities';
import { EntityType } from '@qc/shared/enums';
import { AuditLogService } from '@qc/modules/audit/services/audit-log.service';
import { AuditAction, AuditActorType, AuditOutcome } from '@qc/modules/audit/enums';
import { DocumentProcessingService } from './services/document-processing.service';
import { MLPipelineService } from './services/ml-pipeline.service';
import { PdfGeneratorService } from './services/pdf-generator.service';
import { DocumentParsedFieldEntity } from './entities/document-parsed-field.entity';
import { DocumentTableEntity } from './entities/document-table.entity';
import { QualityReviewEntity } from './entities/quality-review.entity';
import { FinalDispositionEntity } from './entities/final-disposition.entity';
import { S3Service } from '@qc/modules/common/services';
import { FieldValidationService } from './services/field-validation.service';
import { TestRequestPdfService } from './services/test-request-pdf.service';
import { PdfTemplateService } from './services/pdf-template.service';
import { DynamicTestRequestPdfService } from './services/dynamic-test-request-pdf.service';
import { PackagingInspectionPdfService } from './services/packaging-inspection-pdf.service';
import { ValidationType } from './interfaces/validation.interface';
import { ProductService } from '@qc/modules/products/services/products.service';
import { ProductSampleRequirementsService } from '@qc/modules/products/services/product-sample-requirements.service';
import { SchemaConverterService } from './services/schema-converter.service';
import { findBestMatch } from './utils/fuzzy-matching.util';
import { PROCESSING_TIMEOUT_MS } from './constants';
import { CaslAction } from '@qc/modules/casl/enums';
import { UserRole } from '@qc/shared';
import { UserSignatureService } from '@qc/modules/users/services/user-signature.service';
import { DocumentComparisonService } from './services/document-comparison.service';
import { LoopsService } from '@qc/modules/notifications';
import { NotificationService } from '@qc/modules/notifications/services/notification.service';
import { NotificationType, NotificationCategory, NotificationPriority } from '@qc/modules/notifications/enums';
import { DeviationDetectionService } from './services/deviation-detection.service';
import { DeviationsService } from '@qc/modules/products/services/deviations.service';

export interface CreateShipmentRequestDto {
    customer?: string; // Organization UUID
    productId?: string; // Product UUID
    lotNumbers?: string[];
    shipmentRef?: string;
    projectStatus?: string;
    assignees?: Array<{ userId: string; role: string }>;
}

export interface DocumentStats {
    id: string;
    type: string;
    filename: string;
    parseStatus: string | null;
    confidence: number | null; // ML confidence score (0-1 range)
    uploadedAt: Date | null;
    parsedAt: Date | null;
    processingTimeSeconds: number | null; // Calculated from uploadedAt and parsedAt
}

export interface ShipmentResponseDto {
    id: string;
    customer?: string | null; // Organization UUID
    customerName?: string | null; // Organization name from join
    assigneeName?: string | null;
    assigneeTitle?: string | null;
    lotNumbers?: string[];
    shipmentRef?: string | null;
    createdAt: Date;
    updatedAt?: Date;
    projectId?: string | null;
    projectTitle?: string | null;
    projectStatus?: string | null;
    projectDueDate?: Date | null;
    productId?: string | null;
    productNameAndSize?: string | null;
    fabricator?: string | null;
    receivingDate?: Date | null;
    receivingNumber?: string | null;
    warehouse?: string | null;
    isDirectShipment?: boolean | null;
    regulatoryScope?: string | null;
    isDraft?: boolean | null;
    progressPercent?: number | null;
    validationErrorsCount?: number | null;
    validationWarningsCount?: number | null;
    lastValidatedAt?: Date | null;
    predictedReleaseNoLab?: Date | null;
    predictedReleaseWithLab?: Date | null;
    releaseDate?: Date | null;
    documentProvisions?: Record<string, any> | null;
    documents?: DocumentStats[]; // Document processing stats including confidence scores
    assignees?: Array<{ id: string; userId: string; role: string; userName?: string; userEmail?: string }>;
}

@Injectable()
export class ShipmentsService {
    private readonly logger = new Logger(ShipmentsService.name);

    /**
     * Add working days (Mon-Fri) to a date, skipping weekends.
     */
    private addWorkingDays(startDate: Date, days: number): Date {
        const result = new Date(startDate);
        let added = 0;
        while (added < days) {
            result.setDate(result.getDate() + 1);
            const dow = result.getDay();
            if (dow !== 0 && dow !== 6) {
                added++;
            }
        }
        return result;
    }

    constructor(
        private readonly shipmentsRepository: ShipmentsRepository,
        private readonly lotsRepository: LotsRepository,
        private readonly shipmentDocumentsRepository: ShipmentDocumentsRepository,
        private readonly auditLogService: AuditLogService,
        private readonly docService: DocumentProcessingService,
        private readonly mlPipelineService: MLPipelineService,
        private readonly s3Service: S3Service,
        private readonly fieldValidationService: FieldValidationService,
        private readonly productsService: ProductService,
        private readonly productSampleRequirementsService: ProductSampleRequirementsService,
        private readonly schemaConverterService: SchemaConverterService,
        private readonly pdfGeneratorService: PdfGeneratorService,
        private readonly testRequestPdfService: TestRequestPdfService,
        private readonly pdfTemplateService: PdfTemplateService,
        private readonly dynamicTestRequestPdfService: DynamicTestRequestPdfService,
        private readonly packagingInspectionPdfService: PackagingInspectionPdfService,
        private readonly userSignatureService: UserSignatureService,
        private readonly documentComparisonService: DocumentComparisonService,
        private readonly loopsService: LoopsService,
        private readonly notificationService: NotificationService,
        private readonly deviationDetectionService: DeviationDetectionService,
        private readonly deviationsService: DeviationsService,
        @InjectRepository(ContactEntity)
        private readonly contactRepository: Repository<ContactEntity>,
        @InjectRepository(EntityContactEntity)
        private readonly entityContactRepository: Repository<EntityContactEntity>,
        @InjectRepository(QualityReviewEntity)
        private readonly qualityReviewRepository: Repository<QualityReviewEntity>,
        @InjectRepository(FinalDispositionEntity)
        private readonly finalDispositionRepository: Repository<FinalDispositionEntity>,
    ) {}

    async createShipment(payload: CreateShipmentRequestDto, req?: Request): Promise<ShipmentResponseDto> {
        // Validation: Customer is required
        if (!payload.customer) {
            throw new BadRequestException('Customer is required');
        }

        // Validation: At least one assignee (consultant) is required
        if (!payload.assignees?.length) {
            throw new BadRequestException('At least one assignee (consultant) is required');
        }

        // Non-admins can only create dispositions for clients they are assigned to
        const requestingUser = (req as any)?.user;
        if (!requestingUser) {
            throw new ForbiddenException('You do not have access to create a disposition for this client');
        }
        if (requestingUser.role !== UserRole.SYSTEM_ADMIN) {
            const [accessRows] = await this.shipmentsRepository.manager.query(
                `SELECT 1 FROM user_client_access
                 WHERE user_id = $1 AND client_information_record_id = $2
                 LIMIT 1`,
                [requestingUser.id, payload.customer],
            );
            if (!accessRows) {
                throw new ForbiddenException('You do not have access to create a disposition for this client');
            }
        }

        const now = new Date();
        const client = await this.shipmentsRepository.manager.query(
            `SELECT client_name FROM client_information_records WHERE id = $1 AND deleted_at IS NULL`,
            [payload.customer],
        );
        const customerName: string | null = client[0]?.client_name || null;

        if (payload.productId) {
            // Validate product exists and belongs to the customer
            const productCheck = await this.shipmentsRepository.manager.query(
                `SELECT p.id, p.product_name, p.size
                 FROM products p
                 INNER JOIN client_information_record_products cirp
                    ON cirp.product_id = p.id
                 WHERE p.id = $1
                    AND cirp.client_information_record_id = $2
                    AND p.deleted_at IS NULL
                 LIMIT 1`,
                [payload.productId, payload.customer],
            );

            if (!productCheck || productCheck.length === 0) {
                throw new BadRequestException('Product not found or does not belong to the selected customer');
            }
        }

        const saved = await this.shipmentsRepository.save({
            customer: payload.customer,
            productId: payload.productId || null,
            projectStatus: 'Draft',
            isDraft: true,
            progressPercent: 0,
            predictedReleaseNoLab: this.addWorkingDays(now, 3),
            predictedReleaseWithLab: this.addWorkingDays(now, 10),
        } as any);

        // Re-fetch to get trigger-generated shipment_ref
        const shipment = await this.shipmentsRepository.findOneOrFail({ where: { id: saved.id } as any });

        if (payload.lotNumbers?.length) {
            for (const lot of payload.lotNumbers) {
                await this.lotsRepository.save({ shipmentId: shipment.id, lotNumber: lot } as any);
            }
        }

        if (payload.assignees?.length) {
            await this.addAssignees(shipment.id, payload.assignees, req);
        }

        // Notify users with customer access about new disposition (excluding assignees)
        await this.notifyCustomerUsersOfNewDisposition(
            shipment.id,
            payload.customer,
            shipment.shipmentRef,
            payload.assignees?.map(a => a.userId) || [],
            (req as any)?.user?.id,
        );

        await this.seedChecklist(shipment.id);

        await this.appendShipmentActivity({
            shipmentId: shipment.id,
            name: 'Shipment created',
            status: 'COMPLETED',
            executedBy: (req as any)?.user?.id || null,
            completedAt: new Date(),
        });

        await this.auditLogService.createAuditLog(
            {
                actorUserId: (req as any)?.user?.id || null,
                actorType: AuditActorType.USER,
                subjectType: 'shipment',
                subjectId: shipment.id,
                action: AuditAction.SYSTEM_CONFIG_CHANGED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: { event: 'SHIPMENT_CREATED', payload },
            },
            req,
        );

        const lotEntities = payload.lotNumbers ?? [];

        return {
            id: shipment.id,
            customer: shipment.customer,
            customerName,
            lotNumbers: lotEntities,
            shipmentRef: shipment.shipmentRef,
            createdAt: shipment.createdAt,
        };
    }

    async listShipments(user?: any): Promise<ShipmentResponseDto[]> {
        // Filter shipments based on user role and assignments
        let list;
        if (user && user.id && user.role) {
            list = await this.shipmentsRepository.findAccessibleByUser(user.id, user.role);
        } else {
            // Fallback to all shipments if no user context (shouldn't happen with auth guards)
            list = await this.shipmentsRepository.find({ order: { createdAt: 'DESC' } as any });
        }

        // Get all unique customer IDs (filter out non-UUID values)
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        const customerIds = [...new Set(list.map((s) => s.customer).filter((c) => c && uuidRegex.test(c)))];

        // Batch fetch client names from client_information_records
        const clientMap = new Map<string, string>();
        if (customerIds.length > 0) {
            const clients = await this.shipmentsRepository.manager.query(
                `SELECT id, client_name FROM client_information_records WHERE id = ANY($1) AND deleted_at IS NULL`,
                [customerIds],
            );
            clients.forEach((client: any) => clientMap.set(client.id, client.client_name));
        }

        // Batch fetch live validation counts from document_field_validations
        const shipmentIds = list.map((s) => s.id);
        const validationCountsMap = new Map<string, { errors: number; warnings: number }>();
        if (shipmentIds.length > 0) {
            const validationCounts = await this.shipmentsRepository.manager.query(
                `SELECT sd.shipment_id,
                    COUNT(CASE WHEN v.severity = 'error' THEN 1 END)::int AS errors,
                    COUNT(CASE WHEN v.severity = 'warning' THEN 1 END)::int AS warnings
                 FROM document_field_validations v
                 JOIN shipment_documents sd ON sd.id = v.document_id
                 WHERE sd.shipment_id = ANY($1)
                 GROUP BY sd.shipment_id`,
                [shipmentIds],
            );
            validationCounts.forEach((row: any) =>
                validationCountsMap.set(row.shipment_id, {
                    errors: row.errors || 0,
                    warnings: row.warnings || 0,
                }),
            );
        }

        // Batch fetch lot numbers from the lots table
        const lotsMap = new Map<string, string[]>();
        if (shipmentIds.length > 0) {
            const lotRows = await this.shipmentsRepository.manager.query(
                `SELECT shipment_id, lot_number FROM lots WHERE shipment_id = ANY($1) AND deleted_at IS NULL`,
                [shipmentIds],
            );
            lotRows.forEach((row: any) => {
                const existing = lotsMap.get(row.shipment_id) ?? [];
                existing.push(row.lot_number);
                lotsMap.set(row.shipment_id, existing);
            });
        }

        // Batch fetch lot numbers from ML-parsed document fields as fallback
        const parsedLotMap = new Map<string, string[]>();
        if (shipmentIds.length > 0) {
            const parsedLotRows = await this.shipmentsRepository.manager.query(
                `SELECT DISTINCT sd.shipment_id,
                    COALESCE(dpf.accepted_value_text, dpf.value_text) AS lot_number
                 FROM document_parsed_fields dpf
                 JOIN shipment_documents sd ON sd.id = dpf.document_id
                 WHERE sd.shipment_id = ANY($1)
                   AND dpf.field_key IN (
                     'metadata.batch_lot_number',
                     'product_identification.lot_batch_number',
                     'metadata.manufacturer_lot_number',
                     'product_information.batch_lot_number',
                     'product_and_package_details.batch_lot_number',
                     'lotNumber'
                   )
                   AND COALESCE(dpf.accepted_value_text, dpf.value_text) IS NOT NULL
                   AND dpf.deleted_at IS NULL
                   AND sd.deleted_at IS NULL`,
                [shipmentIds],
            );
            parsedLotRows.forEach((row: any) => {
                if (!row.lot_number) return;
                const existing = parsedLotMap.get(row.shipment_id) ?? [];
                existing.push(row.lot_number);
                parsedLotMap.set(row.shipment_id, existing);
            });
        }

        const results: ShipmentResponseDto[] = [];
        for (const s of list) {
            // Use lots table data; fall back to ML-parsed document fields if empty
            const manualLots = lotsMap.get(s.id) ?? [];
            const parsedLots = parsedLotMap.get(s.id) ?? [];
            const resolvedLotNumbers = manualLots.length > 0 ? manualLots : parsedLots;

            // Fetch documents with confidence and processing time
            const documents = await this.shipmentDocumentsRepository.find({
                where: { shipmentId: s.id } as any,
                select: ['id', 'type', 'filename', 'parseStatus', 'confidence', 'uploadedAt', 'parsedAt'],
            });

            // Map documents to DocumentStats with calculated processing time
            const documentStats: DocumentStats[] = documents.map((doc) => {
                let processingTimeSeconds: number | null = null;
                if (doc.uploadedAt && doc.parsedAt) {
                    const diffMs = new Date(doc.parsedAt).getTime() - new Date(doc.uploadedAt).getTime();
                    processingTimeSeconds = Math.round(diffMs / 1000 * 10) / 10; // Round to 1 decimal
                }

                return {
                    id: doc.id,
                    type: doc.type,
                    filename: doc.filename,
                    parseStatus: doc.parseStatus,
                    confidence: doc.confidence,
                    uploadedAt: doc.uploadedAt,
                    parsedAt: doc.parsedAt,
                    processingTimeSeconds,
                };
            });

            const liveCounts = validationCountsMap.get(s.id);

            results.push({
                id: s.id,
                customer: s.customer,
                customerName: s.customer ? clientMap.get(s.customer) || null : null,
                assigneeName: s.assigneeName,
                assigneeTitle: s.assigneeTitle,
                lotNumbers: resolvedLotNumbers,
                shipmentRef: s.shipmentRef,
                createdAt: s.createdAt,
                updatedAt: s.updatedAt,
                projectId: s.projectId,
                projectTitle: s.projectTitle,
                projectStatus: s.projectStatus,
                projectDueDate: s.projectDueDate,
                productId: s.productId,
                productNameAndSize: s.productNameAndSize,
                fabricator: s.fabricator,
                receivingDate: s.receivingDate,
                receivingNumber: s.receivingNumber,
                warehouse: s.warehouse,
                isDirectShipment: s.isDirectShipment,
                regulatoryScope: s.regulatoryScope,
                isDraft: s.isDraft,
                progressPercent: s.progressPercent,
                validationErrorsCount: liveCounts?.errors ?? s.validationErrorsCount,
                validationWarningsCount: liveCounts?.warnings ?? s.validationWarningsCount,
                lastValidatedAt: s.lastValidatedAt,
                documentProvisions: s.documentProvisions,
                documents: documentStats, // Include document stats
                assignees: [],
            });
        }
        return results;
    }

    async getShipment(id: string, user?: any): Promise<any> {
        const shipment = await this.shipmentsRepository.findOne({ where: { id } as any });
        if (!shipment) return null;

        // Check if user has access to this shipment
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, id);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        // Get customer name from client_information_records table
        let customerName: string | null = null;
        if (shipment.customer) {
            const client = await this.shipmentsRepository.manager.query(
                `SELECT client_name FROM client_information_records WHERE id = $1 AND deleted_at IS NULL`,
                [shipment.customer],
            );
            customerName = client[0]?.client_name || null;
        }

        // Auto-seed checklist if missing (for existing shipments created before checklist feature)
        const checklistCount = await this.shipmentsRepository.manager.query(
            `SELECT COUNT(*) as count FROM shipment_checklist_items WHERE shipment_id = $1`,
            [id],
        );
        if (checklistCount[0]?.count === '0') {
            await this.seedChecklist(id);

            // Update checklist for any existing documents
            const existingDocs = await this.shipmentDocumentsRepository.find({ where: { shipmentId: id } as any });
            for (const doc of existingDocs) {
                await this.shipmentsRepository.manager.query(
                    `UPDATE shipment_checklist_items
                     SET status = $1, document_id = $2, updated_at = now()
                     WHERE shipment_id = $3 AND document_type = $4`,
                    [this.isArchivedType(doc.type) ? 'Uploaded' : 'Parsed', doc.id, id, doc.type],
                );
            }

            await this.updateProgress(id);
        }

        const lots = await this.lotsRepository.find({ where: { shipmentId: id } as any });
        const allDocuments = await this.shipmentDocumentsRepository.find({ where: { shipmentId: id } as any });

        // Deduplicate: when multiple documents of the same type exist without replaced_by_id links,
        // identify older ones as implicitly replaced by the latest one of that type
        // For CertificateOfAnalysis with testingCategory, group by BOTH type and category
        const nonFailedDocs = allDocuments.filter((doc: any) => doc.parseStatus !== 'Failed');
        const docsByTypeAndCategory = new Map<string, typeof nonFailedDocs>();
        for (const doc of nonFailedDocs) {
            // Create a composite key: for COA with testingCategory, include it in the key
            const key = doc.type === 'CertificateOfAnalysis' && doc.testingCategory
                ? `${doc.type}:${doc.testingCategory}`
                : doc.type;

            if (!docsByTypeAndCategory.has(key)) {
                docsByTypeAndCategory.set(key, []);
            }
            docsByTypeAndCategory.get(key)!.push(doc);
        }

        const implicitReplacedByMap = new Map<string, string>(); // old doc ID -> latest doc ID
        for (const [key, typeDocs] of docsByTypeAndCategory) {
            // Skip automatic deduplication for CertificateOfAnalysis documents
            // Allow multiple COA documents per testingCategory to coexist
            if (key.startsWith('CertificateOfAnalysis')) {
                continue;
            }

            const sorted = typeDocs.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
            const unlinked = sorted.filter((d) => !d.replacedById);
            if (unlinked.length > 1) {
                const latest = unlinked[unlinked.length - 1];
                for (let i = 0; i < unlinked.length - 1; i++) {
                    implicitReplacedByMap.set(unlinked[i].id, latest.id);
                }
            }
        }

        // Get IDs of all replaced documents (explicit + implicit) to fetch their parsed fields
        const explicitReplacedDocIds = allDocuments.filter((d) => d.replacedById).map((d) => d.id);
        const implicitReplacedDocIds = Array.from(implicitReplacedByMap.keys());
        const allReplacedDocIds = [...explicitReplacedDocIds, ...implicitReplacedDocIds];

        // Fetch parsed fields for replaced documents
        let replacedDocFields: Record<string, Record<string, any>> = {};
        if (allReplacedDocIds.length > 0) {
            const fieldsRows: Array<any> = await this.shipmentDocumentsRepository.manager.query(
                `SELECT document_id, field_key, COALESCE(accepted_value_text, value_text) as v_text,
                        COALESCE(accepted_value_number, value_number) as v_num,
                        COALESCE(accepted_value_boolean, value_boolean) as v_bool,
                        COALESCE(accepted_value_date, value_date) as v_date
                 FROM document_parsed_fields WHERE document_id = ANY($1)`,
                [allReplacedDocIds],
            );
            for (const r of fieldsRows) {
                if (!replacedDocFields[r.document_id]) {
                    replacedDocFields[r.document_id] = {};
                }
                const val = r.v_text ?? r.v_num ?? r.v_bool ?? r.v_date ?? null;
                replacedDocFields[r.document_id][r.field_key] = val;
            }
        }

        // Build a map of document ID -> documents that it replaced (for showing previous versions)
        const replacedDocsMap = new Map<string, any[]>();

        // Add explicit replacements (replaced_by_id linked)
        for (const doc of allDocuments) {
            if (doc.replacedById) {
                if (!replacedDocsMap.has(doc.replacedById)) {
                    replacedDocsMap.set(doc.replacedById, []);
                }
                replacedDocsMap.get(doc.replacedById)!.push({
                    id: doc.id,
                    type: doc.type,
                    filename: doc.filename,
                    createdAt: doc.createdAt,
                    fields: replacedDocFields[doc.id] || {},
                });
            }
        }

        // Add implicit replacements (same-type dedup)
        for (const [oldDocId, latestDocId] of implicitReplacedByMap) {
            const oldDoc = allDocuments.find((d) => d.id === oldDocId);
            if (oldDoc) {
                if (!replacedDocsMap.has(latestDocId)) {
                    replacedDocsMap.set(latestDocId, []);
                }
                replacedDocsMap.get(latestDocId)!.push({
                    id: oldDoc.id,
                    type: oldDoc.type,
                    filename: oldDoc.filename,
                    createdAt: oldDoc.createdAt,
                    fields: replacedDocFields[oldDoc.id] || {},
                });
            }
        }

        // Filter out failed documents (upload failures or ML processing failures)
        // Keep replaced documents in the list but mark them - they'll be filtered in frontend for Review Parsed Data
        // but still visible in Overview for audit purposes
        const documents = nonFailedDocs
            .map((doc: any) => ({
                ...doc,
                replacedById: doc.replacedById || implicitReplacedByMap.get(doc.id) || null,
                // Include documents that this document replaced (for "View Previous Version" feature)
                replacedDocuments: replacedDocsMap.get(doc.id) || undefined,
            }));

        const assignees = await this.shipmentsRepository.getAssignees(id);

        // Load linked product if available using ProductsService
        let product: {
            id: string;
            productName: string;
            clientProductNumber: string;
            size: string;
            dosageForm: string;
            din: string;
            npn: string;
            activeIngredients: string;
            dosageStrength: string;
            shelfLifeMonths: number;
        } | null = null;

        if (shipment.productId) {
            try {
                const productEntity = await this.productsService.findOne(shipment.productId);
                if (productEntity) {
                    // Map Product entity to the required DTO
                    product = {
                        id: productEntity.id,
                        productName: productEntity.productName,
                        clientProductNumber: productEntity.clientProductNumber,
                        size: productEntity.size,
                        dosageForm: productEntity.dosageForm,
                        din: productEntity.din,
                        npn: productEntity.npn,
                        activeIngredients: productEntity.activeIngredients,
                        dosageStrength: productEntity.dosageStrength,
                        shelfLifeMonths: productEntity.shelfLifeMonths
                    };
                }
            } catch (error) {
                // If product not found or error occurs, product remains null
                const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                this.logger.warn(`Failed to load product ${shipment.productId}: ${errorMessage}`);
            }
        }

        // Fetch ALL parsed fields and tables for all documents in ONE query (solve N+1 problem)
        const docIds = documents.map((d) => (d as any).id).filter(Boolean);
        let allFields: any[] = [];
        let allTables: any[] = [];
        let checklist: any[] = [];
        let steps: any[] = [];

        if (docIds.length > 0) {
            // Single query to get all parsed fields for all documents (sorted by field_key for consistency)
            const fieldsRepo = this.shipmentDocumentsRepository.manager.getRepository(DocumentParsedFieldEntity);
            allFields = await fieldsRepo.find({
                where: { documentId: In(docIds) } as any,
                order: { fieldKey: 'ASC' } as any,
            });

            // Single query to get all tables for all documents
            allTables = await this.shipmentsRepository.manager.query(
                `SELECT document_id, name, rows FROM document_tables WHERE document_id = ANY($1)`,
                [docIds],
            );
        }

        // Group fields by document ID
        const fieldsByDocId = new Map<string, any[]>();
        for (const field of allFields) {
            const docId = field.documentId;
            if (!fieldsByDocId.has(docId)) {
                fieldsByDocId.set(docId, []);
            }
            fieldsByDocId.get(docId)!.push(field);
        }

        // Group tables by document ID
        const tablesByDocId = new Map<string, any[]>();
        for (const table of allTables) {
            const docId = table.document_id;
            if (!tablesByDocId.has(docId)) {
                tablesByDocId.set(docId, []);
            }
            tablesByDocId.get(docId)!.push({ name: table.name, rows: table.rows });
        }

        // Separate PhysicalInspectionPhoto documents for grouping
        const physicalInspectionDocs = documents.filter((doc: any) => doc.type === 'PhysicalInspectionPhoto');
        const otherDocuments = documents.filter((doc: any) => doc.type !== 'PhysicalInspectionPhoto');

        // Enrich regular documents (non-PhysicalInspectionPhoto)
        const enrichedDocuments = otherDocuments.map((doc) => {
            const parsedFields = fieldsByDocId.get((doc as any).id) || [];
            const docAny = doc as any;

            // Compute user-friendly status for frontend display
            let displayStatus = docAny.parseStatus || 'Pending';
            if (displayStatus === 'Pending' && docAny.mlJobId) {
                // Document has been sent to ML but not yet completed
                displayStatus = 'Processing';
            } else if (displayStatus === 'Parsing') {
                // ML is actively processing
                displayStatus = 'Processing';
            } else if (displayStatus === 'Parsed') {
                displayStatus = 'Completed';
            } else if (displayStatus === 'Archived') {
                displayStatus = 'Archived';
            }

            // Check if document is stuck (processing for more than 1 hour)
            if (displayStatus === 'Processing') {
                const now = new Date().getTime();
                const updatedAt = docAny.updatedAt ? new Date(docAny.updatedAt).getTime() : 0;
                const createdAt = docAny.createdAt ? new Date(docAny.createdAt).getTime() : 0;
                const lastChangeTime = Math.max(updatedAt, createdAt);

                if (lastChangeTime > 0) {
                    const elapsedTime = now - lastChangeTime;
                    if (elapsedTime > PROCESSING_TIMEOUT_MS) {
                        // Document has been processing for too long - mark as Failed
                        displayStatus = 'Failed';
                    }
                }
            }

            // Use document-level confidence from database (set by ML pipeline)
            // This is the overall confidence score from the ML model, not average of fields
            const confidence: number | null =
                docAny.confidence !== null && docAny.confidence !== undefined ? Number(docAny.confidence) : null;

            return {
                ...doc,
                parsedFields: parsedFields,
                tables: tablesByDocId.get((doc as any).id) || [],
                displayStatus, // User-friendly status for UI
                isProcessing: displayStatus === 'Processing', // Boolean flag for easy checking
                confidence, // Document-level confidence from ML pipeline (0-1 scale)
            };
        });

        // Handle PhysicalInspectionPhoto documents
        if (physicalInspectionDocs.length > 0) {
            const enrichedPhysicalInspectionDocs = physicalInspectionDocs.map((doc) => {
                const docAny = doc as any;
                const isGroupedDoc = docAny.mimeType === 'image/group';

                let displayStatus = docAny.parseStatus || 'Pending';

                if (displayStatus === 'Pending' && docAny.mlJobId) {
                    displayStatus = 'Processing';
                } else if (displayStatus === 'Parsing') {
                    displayStatus = 'Processing';
                } else if (displayStatus === 'Parsed') {
                    displayStatus = 'Completed';
                }

                const docFields = isGroupedDoc ? (fieldsByDocId.get(docAny.id) || []) : [];
                const docTables = isGroupedDoc ? (tablesByDocId.get(docAny.id) || []) : [];

                return {
                    ...doc,
                    parsedFields: docFields,
                    tables: docTables,
                    displayStatus,
                    isProcessing: displayStatus === 'Processing',
                    confidence: docAny.confidence !== null ? Number(docAny.confidence) : null,
                };
            });

            enrichedDocuments.push(...enrichedPhysicalInspectionDocs);

            this.logger.log(
                `Added ${physicalInspectionDocs.length} PhysicalInspectionPhoto documents (including grouped document if exists)`,
            );
        }

        // Fetch checklist items
        checklist = await this.shipmentsRepository.manager.query(
            `SELECT id, document_type as "documentType", label, is_required as "isRequired",
                    is_archive_only as "isArchiveOnly", status, document_id as "documentId",
                    item_order as "order"
             FROM shipment_checklist_items
             WHERE shipment_id=$1
             ORDER BY item_order`,
            [id],
        );

        // Steps are deprecated in activity-only mode
        steps = [];

        const result = {
            ...shipment,
            customerName,
            product,
            lotNumbers: lots.map((l) => l.lotNumber),
            documents: enrichedDocuments,
            assignees,
            checklist,
            steps,
            canUpdate: await this.canUserUpdateShipment(user, id),
            // @ts-ignore include drafts/progress for detail too
            progressPercent: (shipment as any).progressPercent,
            isDraft: (shipment as any).isDraft,
        };

        return result;
    }

    async updateShipment(
        id: string,
        updates: Partial<CreateShipmentRequestDto>,
        req?: Request,
        user?: any,
    ): Promise<any> {
        // Check if user has access to this shipment
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Update, user, id);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        // Capture previous status before update for change detection
        let previousStatus: string | null = null;
        if (updates.projectStatus !== undefined) {
            const current = await this.shipmentsRepository.findOne({ where: { id } as any });
            previousStatus = current?.projectStatus || null;
        }

        await this.shipmentsRepository.update(
            { id } as any,
            {
                customer: updates.customer ?? null,
                shipmentRef: updates.shipmentRef ?? null,
                ...(updates.projectStatus !== undefined && { projectStatus: updates.projectStatus }),
                ...((updates as any).predictedReleaseNoLab !== undefined && { predictedReleaseNoLab: (updates as any).predictedReleaseNoLab }),
                ...((updates as any).predictedReleaseWithLab !== undefined && { predictedReleaseWithLab: (updates as any).predictedReleaseWithLab }),
                ...((updates as any).releaseDate !== undefined && { releaseDate: (updates as any).releaseDate }),
            } as any,
        );

        if (updates.assignees?.length) {
            await this.addAssignees(id, updates.assignees, req);
        }

        // Notify assigned users when status changes
        if (updates.projectStatus !== undefined && updates.projectStatus !== previousStatus) {
            await this.notifyAssigneesOfStatusChange(id, previousStatus, updates.projectStatus, user?.id);
        }

        await this.auditLogService.createAuditLog(
            {
                actorUserId: user?.id || (req as any)?.user?.id || null,
                actorType: AuditActorType.USER,
                subjectType: 'shipment',
                subjectId: id,
                action: AuditAction.SYSTEM_CONFIG_CHANGED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: { event: 'SHIPMENT_UPDATED', updates },
            },
            req,
        );

        return this.getShipment(id);
    }

    /**
     * Notify users with customer access about new disposition creation.
     * Excludes assignees to avoid duplicate notifications.
     */
    private async notifyCustomerUsersOfNewDisposition(
        shipmentId: string,
        customerId: string,
        shipmentRef: string | null,
        assigneeUserIds: string[],
        creatorUserId?: string,
    ): Promise<void> {
        try {
            // Get all users with access to this customer
            const customerUsers = await this.shipmentsRepository.manager.query(
                `SELECT DISTINCT user_id FROM user_client_access
                 WHERE client_information_record_id = $1`,
                [customerId],
            );

            if (!customerUsers?.length) {
                return;
            }

            const assigneeSet = new Set(assigneeUserIds);
            let notificationsSent = 0;

            for (const row of customerUsers) {
                const userId = row.user_id;

                // Skip if user is an assignee (they already get PROJECT_ASSIGNED notification)
                if (assigneeSet.has(userId)) {
                    continue;
                }

                try {
                    await this.notificationService.create({
                        userId,
                        type: NotificationType.PROJECT_CREATED,
                        category: NotificationCategory.PROJECT_LIFECYCLE,
                        priority: NotificationPriority.HIGH,
                        title: `New disposition created: ${shipmentRef}`,
                        message: `A new disposition ${shipmentRef} has been created for a client you have access to.`,
                        metadata: {
                            shipmentId,
                            shipmentRef,
                            customerId,
                        },
                        actionUrl: `/release/${shipmentId}`,
                        relatedEntityId: shipmentId,
                        relatedEntityType: 'shipment',
                    });
                    notificationsSent++;
                } catch (error) {
                    this.logger.warn(`Failed to send disposition created notification to user ${userId}: ${error.message}`);
                }
            }

            if (notificationsSent > 0) {
                this.logger.log(`Sent ${notificationsSent} disposition created notifications for shipment ${shipmentRef}`);
            }
        } catch (error) {
            this.logger.error(`Error notifying customer users of new disposition: ${error.message}`);
        }
    }

    async addAssignees(id: string, assignees: Array<{ userId: string; role: string }>, req?: Request): Promise<void> {
        if (!assignees?.length) return;
        await this.shipmentsRepository.addAssignees(id, assignees);
        await this.auditLogService.createAuditLog(
            {
                actorUserId: (req as any)?.user?.id || null,
                actorType: AuditActorType.USER,
                subjectType: 'shipment',
                subjectId: id,
                action: AuditAction.SYSTEM_CONFIG_CHANGED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: { event: 'SHIPMENT_ASSIGNEES_ADDED', assignees },
            },
            req,
        );

        // Send notification to each newly assigned user
        const shipment = await this.shipmentsRepository.findOne({ where: { id } as any });
        const ref = shipment?.shipmentRef || id;
        for (const assignee of assignees) {
            try {
                await this.notificationService.create({
                    userId: assignee.userId,
                    type: NotificationType.PROJECT_ASSIGNED,
                    category: NotificationCategory.PROJECT_LIFECYCLE,
                    priority: NotificationPriority.HIGH,
                    title: `You have been assigned to disposition ${ref}`,
                    message: `You have been assigned as ${assignee.role} to disposition ${ref}.`,
                    metadata: {
                        shipmentId: id,
                        shipmentRef: ref,
                        assignedRole: assignee.role,
                    },
                    actionUrl: `/release/${id}`,
                    relatedEntityId: id,
                    relatedEntityType: 'shipment',
                });
            } catch (error) {
                this.logger.warn(`Failed to send assignment notification to user ${assignee.userId}: ${error.message}`);
            }
        }
    }

    private async notifyAssigneesOfStatusChange(
        shipmentId: string,
        previousStatus: string | null,
        newStatus: string,
        actorUserId?: string,
    ): Promise<void> {
        try {
            const shipment = await this.shipmentsRepository.findOne({ where: { id: shipmentId } as any });
            const ref = shipment?.shipmentRef || shipmentId;
            const assignees = await this.shipmentsRepository.getAssignees(shipmentId);

            for (const assignee of assignees) {
                // Don't notify the user who made the change
                if (assignee.userId === actorUserId) continue;
                try {
                    await this.notificationService.create({
                        userId: assignee.userId,
                        type: NotificationType.PROJECT_STATUS_CHANGED,
                        category: NotificationCategory.PROJECT_LIFECYCLE,
                        priority: NotificationPriority.NORMAL,
                        title: `Disposition ${ref} status changed to ${newStatus}`,
                        message: `Disposition ${ref} status changed from ${previousStatus || 'N/A'} to ${newStatus}.`,
                        metadata: {
                            shipmentId,
                            shipmentRef: ref,
                            previousStatus,
                            newStatus,
                        },
                        actionUrl: `/release/${shipmentId}`,
                        relatedEntityId: shipmentId,
                        relatedEntityType: 'shipment',
                    });
                } catch (error) {
                    this.logger.warn(`Failed to send status change notification to user ${assignee.userId}: ${error.message}`);
                }
            }
        } catch (error) {
            this.logger.warn(`Failed to send status change notifications for shipment ${shipmentId}: ${error.message}`);
        }
    }

    async removeAssignee(id: string, userId: string, role: string, req?: Request): Promise<void> {
        await this.shipmentsRepository.removeAssignee(id, userId, role);
        await this.auditLogService.createAuditLog(
            {
                actorUserId: (req as any)?.user?.id || null,
                actorType: AuditActorType.USER,
                subjectType: 'shipment',
                subjectId: id,
                action: AuditAction.SYSTEM_CONFIG_CHANGED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: { event: 'SHIPMENT_ASSIGNEE_REMOVED', userId, role },
            },
            req,
        );
    }

    /**
     * Allow QCO/Consultants to self-assign to a shipment
     */
    async selfAssign(id: string, req?: Request): Promise<void> {
        const user = (req as any)?.user;
        if (!user?.id || !user?.role) {
            throw new ForbiddenException('User not authenticated');
        }

        // Only allow QC_OFFICER role to self-assign
        if (user.role !== UserRole.QC_OFFICER) {
            throw new ForbiddenException('Only Quality Control Officers can self-assign to dispositions');
        }

        // Check if already assigned
        const assignees = await this.shipmentsRepository.getAssignees(id);
        const isAlreadyAssigned = assignees.some((a) => a.userId === user.id);
        if (isAlreadyAssigned) {
            return; // Already assigned, no need to add again
        }

        // Add the user as an assignee with their role
        await this.shipmentsRepository.addAssignees(id, [{ userId: user.id, role: user.role }]);

        await this.auditLogService.createAuditLog(
            {
                actorUserId: user.id,
                actorType: AuditActorType.USER,
                subjectType: 'shipment',
                subjectId: id,
                action: AuditAction.SYSTEM_CONFIG_CHANGED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: { event: 'SHIPMENT_SELF_ASSIGNED', userId: user.id, role: user.role },
            },
            req,
        );
    }

    /**
     * Check if user can access a shipment for a specific action (Read, Update, etc.)
     * This is used in addition to CASL checks to enforce assignment-based access
     */
    private async canUserAccessShipment(action: CaslAction, user: any, shipmentId: string): Promise<boolean> {
        if (!user) return false;

        const role = user?.role;

        // Admins and QC Officers have full access to all shipments
        if (role === UserRole.SYSTEM_ADMIN || role === UserRole.QC_OFFICER) {
            return true;
        }

        // Check if user is assigned to this shipment
        const assignees = await this.shipmentsRepository.getAssignees(shipmentId);
        const isAssigned = assignees.some((a) => a.userId === user.id);

        if (isAssigned) {
            // QC_OFFICER/QCO: Can Read and Update if assigned
            if (role === UserRole.QC_OFFICER) {
                return [CaslAction.Read, CaslAction.Update].includes(action);
            }

            // Auditor: Can only Read if assigned
            if (role === UserRole.AUDITOR) {
                return action === CaslAction.Read;
            }
        }

        // For Read actions, also allow if user has client access to the shipment's customer
        // (consistent with the list endpoint which shows shipments by client access)
        if (action === CaslAction.Read) {
            const accessibleIds = await this.shipmentsRepository.getAccessibleShipmentIds(user.id, role);
            if (accessibleIds.includes(shipmentId)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @deprecated Use canUserAccessShipment instead
     * Kept for backward compatibility
     */
    private async canUserUpdateShipment(user: any, shipmentId: string): Promise<boolean> {
        return this.canUserAccessShipment(CaslAction.Update, user, shipmentId);
    }

    /**
     * Check shipment access for document operations - throws ForbiddenException if no access
     * Returns both document entity and shipment ID to avoid double-fetching
     */
    private async checkShipmentAccessForDocument(
        documentId: string,
        user: any,
        action: CaslAction,
    ): Promise<{ document: any; shipmentId: string }> {
        // Get document to find its shipment
        const doc = await this.shipmentDocumentsRepository.findOne({ where: { id: documentId } as any });
        if (!doc) {
            throw new BadRequestException('Document not found');
        }

        const shipmentId = (doc as any).shipmentId;

        // Check if user has access to this shipment
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(action, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        return { document: doc, shipmentId };
    }

    async processAndStoreDocument(
        shipmentId: string,
        documentType: string,
        file: Express.Multer.File | undefined,
        user?: any,
        oldDocumentId?: string,
        testingCategory?: string,
    ): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        // Check if user has access to this shipment
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Update, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        // Create document record first to get ID
        const doc = await this.shipmentDocumentsRepository.save({
            shipmentId,
            type: documentType,
            filename: file.originalname,
            mimeType: file.mimetype,
            storageUri: null, // Will be updated after S3 upload
            uploadedBy: user?.id || null,
            uploadedAt: new Date(),
            parseStatus: 'Pending',
            testingCategory: testingCategory || null,
        } as any);

        try {
            // Upload to S3
            const { storageUri, sha256 } = await this.s3Service.uploadDocument({
                type: 'shipment',
                file,
                shipmentId,
                documentId: doc.id,
            });

            // Update document with S3 URI and hash
            await this.shipmentDocumentsRepository.update(
                { id: doc.id } as any,
                {
                    storageUri,
                    sha256,
                } as any,
            );

            this.logger.log(`Document uploaded to S3: ${doc.id}, URI: ${storageUri}`);

            // Update checklist item status
            await this.shipmentsRepository.manager.query(
                `UPDATE shipment_checklist_items
                 SET status = 'Uploaded', document_id = $1, updated_at = now()
                 WHERE shipment_id = $2 AND document_type = $3`,
                [doc.id, shipmentId, documentType],
            );

            await this.appendShipmentActivity({
                shipmentId,
                name: this.getActivityDisplayNameForDocumentType(documentType),
                status: 'UPLOADED',
                executedBy: user?.id || null,
                completedAt: new Date(),
                storageUri,
            });

            // For archived types, skip ML processing
            if (this.isArchivedType(documentType)) {
                await this.shipmentDocumentsRepository.update(
                    { id: doc.id } as any,
                    { parseStatus: 'Archived' } as any,
                );

                if (oldDocumentId) {
                    await this.purgeAndSoftDeleteDocument(shipmentId, oldDocumentId);
                }

                return { documentId: doc.id, documentType, status: 'archived' };
            }

            // Send to ML pipeline for processing
            const callbackUrl = this.mlPipelineService.getCallbackUrl(shipmentId, doc.id, oldDocumentId);

            const mlResponse = await this.mlPipelineService.processDocument({
                documentId: doc.id,
                storageUri,
                documentType,
                callbackUrl,
            });

            // Update parse status with job ID
            await this.shipmentDocumentsRepository.update(
                { id: doc.id } as any,
                {
                    parseStatus: 'Parsing',
                    mlJobId: mlResponse.jobId,
                } as any,
            );

            this.logger.log(`Document sent to ML pipeline: ${doc.id}, Job ID: ${mlResponse.jobId}`);

            return {
                documentId: doc.id,
                documentType,
                status: 'processing',
                mlJobId: mlResponse.jobId,
                message: 'Document uploaded and sent to ML pipeline for processing',
            };
        } catch (error) {
            // If upload or ML submission fails, mark document as failed
            await this.shipmentDocumentsRepository.update({ id: doc.id } as any, { parseStatus: 'Failed' } as any);

            await this.appendShipmentActivity({
                shipmentId,
                name: this.getActivityDisplayNameForDocumentType(documentType),
                status: 'FAILED',
                executedBy: user?.id || null,
                completedAt: new Date(),
            });

            this.logger.error(`Failed to process document ${doc.id}: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Get a signed download URL for a document
     */
    async getDocumentDownloadUrl(documentId: string, user?: any): Promise<any> {
        // Check access and get document in one call
        const result = await this.checkShipmentAccessForDocument(documentId, user, CaslAction.Read);
        const doc = result.document;

        if (!doc.storageUri) {
            throw new BadRequestException('Document has no storage URI');
        }

        const url = await this.s3Service.getSignedDownloadUrl(doc.storageUri, 3600); // 1 hour expiry
        return { data: { url } };
    }

    /**
     * Handle ML pipeline callback with parsed results (ai-processors format)
     */
    async handleMLCallback(shipmentId: string, documentId: string, payload: any): Promise<any> {
        this.logger.log(`Received ML callback for document ${documentId}: ${JSON.stringify(payload)}`);

        const doc = await this.shipmentDocumentsRepository.findOne({ where: { id: documentId } as any });
        if (!doc) {
            throw new BadRequestException('Document not found');
        }

        if ((doc as any).shipmentId !== shipmentId) {
            throw new BadRequestException('Document does not belong to this shipment');
        }

        // Validate callback payload
        if (!this.mlPipelineService.validateCallbackPayload(payload)) {
            throw new BadRequestException('Invalid callback payload');
        }

        // Handle FAILED status (ai-processors format)
        if (payload.status === 'REJECTED' || payload.status === 'FAILED') {
            await this.shipmentDocumentsRepository.update(
                { id: documentId } as any,
                {
                    parseStatus: 'Failed',
                    mlErrorMessage: payload.errorMessage || 'ML processing failed',
                } as any,
            );

            this.logger.error(`ML processing failed for document ${documentId}: ${payload.errorMessage}`);

            await this.appendShipmentActivity({
                shipmentId,
                name: this.getActivityDisplayNameForDocumentType((doc as any).type),
                status: 'FAILED',
                executedBy: (doc as any).uploadedBy || null,
                completedAt: new Date(),
                storageUri: (doc as any).storageUri || null,
            });

            return { status: 'failed', message: payload.errorMessage };
        }

        // Handle COMPLETED status
        if (payload.status === 'COMPLETED') {
            try {
                // Download extracted data from S3
                if (!payload.resultUrl) {
                    throw new Error('Missing resultUrl in callback payload');
                }

                this.logger.log(`Downloading extracted data from: ${payload.resultUrl}`);
                const extractedData = await this.s3Service.downloadJson(payload.resultUrl);

                this.logger.log('Downloaded file:', extractedData);

                // Load schema for this document type to get all expected fields
                let schemaFieldKeys: string[] = [];
                try {
                    const schema = await this.schemaConverterService.loadSchema(doc.type);
                    schemaFieldKeys = this.extractSchemaFieldKeys(schema);
                    this.logger.log(`Loaded schema for ${doc.type}: ${schemaFieldKeys.length} fields defined`);
                } catch (error) {
                    this.logger.warn(
                        `Could not load schema for document type ${doc.type}: ${error.message}. Will save only LLM-returned fields.`,
                    );
                }

                const fieldsRepo = this.shipmentDocumentsRepository.manager.getRepository(DocumentParsedFieldEntity);

                // Clear existing parsed fields/tables so schema/key changes don't leave stale rows behind
                await fieldsRepo.delete({ documentId } as any);
                await this.shipmentsRepository.manager.query(`DELETE FROM document_tables WHERE document_id = $1`, [documentId]);

                // Convert confidence from percentage (0-100) to decimal (0-1) for database storage
                const confidenceDecimal = payload.confidence ? payload.confidence / 100 : null;

                // Determine which fields to save:
                // - If schema is available, use all schema fields
                // - Otherwise, fall back to only LLM-returned fields
                const fieldsToSave =
                    schemaFieldKeys.length > 0 ? schemaFieldKeys : this.extractFieldKeysFromExtractedData(extractedData);

                this.logger.log(
                    `Saving ${fieldsToSave.length} fields (${schemaFieldKeys.length} from schema)`,
                );

                for (const fieldKey of fieldsToSave) {
                    const { value: rawFieldValue, confidence: extractedConfidence } = this.getValueAndConfidence(
                        extractedData,
                        fieldKey,
                    );

                    // Skip arrays (they'll be stored as tables)
                    if (Array.isArray(rawFieldValue)) {
                        continue;
                    }

                    await this.saveParsedField(fieldsRepo, {
                        documentId,
                        fieldKey,
                        fieldValue: rawFieldValue ?? null,
                        confidence: extractedConfidence,
                    });
                }

                // Store arrays as tables
                await this.storeArraysAsTables(documentId, extractedData);

                // Mark as parsed and store document-level confidence
                await this.shipmentDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        parsedAt: new Date(),
                        parseStatus: 'Parsed',
                        confidence: confidenceDecimal, // Store document-level confidence from ML pipeline
                    } as any,
                );

                // If this upload was a replacement, purge the old document now that the new one is parsed
                const oldDocumentId = (payload as any)?.oldDocumentId;
                if (oldDocumentId && typeof oldDocumentId === 'string') {
                    await this.purgeAndSoftDeleteDocument(shipmentId, oldDocumentId);
                }

                // Update checklist item status
                await this.shipmentsRepository.manager.query(
                    `UPDATE shipment_checklist_items
                     SET status = 'Parsed', updated_at = now()
                     WHERE document_id = $1`,
                    [documentId],
                );
                await this.updateProgress(shipmentId);

                await this.appendShipmentActivity({
                    shipmentId,
                    name: this.getActivityDisplayNameForDocumentType((doc as any).type),
                    status: 'COMPLETED',
                    executedBy: (doc as any).uploadedBy || null,
                    completedAt: new Date(),
                    storageUri: (doc as any).storageUri || null,
                });

                this.logger.log(`Successfully processed ML callback for document ${documentId}`);
                this.logger.log(
                    `Saved ${fieldsToSave.length} fields, Confidence: ${payload.confidence}%`,
                );

                // Check if this is a packaging inspection document (grouped by shipmentId + documentType)
                if ((doc as any).type === 'PhysicalInspectionPhoto') {
                    this.logger.log(`Document ${documentId} is a PhysicalInspectionPhoto - checking group processing`);

                    // Check if all PhysicalInspectionPhoto documents for this shipment are processed
                    await this.checkAndProcessPackagingInspectionGroup(shipmentId);
                } else {
                    // Note: Product linking now happens during COA validation, not from Receiving Report
                    this.logger.log(`Triggering automatic validation for document ${documentId}`);
                    await this.autoValidateAfterProcessing(documentId);
                }

                // Trigger deviation detection for the shipment (non-blocking)
                this.logger.log(`Triggering deviation detection for shipment ${shipmentId}`);
                this.deviationDetectionService.analyzeShipmentIfNeeded(shipmentId).catch((err) => {
                    this.logger.error(`Deviation detection failed for shipment ${shipmentId}: ${err.message}`);
                });

                // Auto-create deviation record from parsed deviation documents (non-blocking)
                if (['FabricatorDeviation', 'LabDeviation'].includes(doc.type)) {
                    this.createDeviationFromParsedDocument(shipmentId, doc.id, doc.type).catch((err) => {
                        this.logger.error(`Auto-create deviation failed for document ${doc.id}: ${err.message}`);
                    });
                }

                return {
                    status: 'success',
                    fieldsCount: fieldsToSave.length,
                    confidence: payload.confidence,
                };
            } catch (error) {
                this.logger.error(`Failed to process extracted data: ${error.message}`, error.stack);

                await this.shipmentDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        parseStatus: 'Failed',
                        mlErrorMessage: `Failed to process extracted data: ${error.message}`,
                    } as any,
                );

                throw error;
            }
        }

        return { status: 'unknown' };
    }

    private async purgeAndSoftDeleteDocument(shipmentId: string, documentId: string): Promise<void> {
        const doc = await this.shipmentDocumentsRepository.findOne({
            where: { id: documentId, shipmentId } as any,
        });

        if (!doc) {
            this.logger.warn(`Replacement cleanup skipped: old document ${documentId} not found on shipment ${shipmentId}`);
            return;
        }

        // Purge parsed fields and tables explicitly (soft-delete doesn't cascade in DB)
        // Wrap all operations in a transaction to ensure atomicity
        await this.shipmentsRepository.manager.transaction(async (transactionalEntityManager) => {
            await transactionalEntityManager.query(`DELETE FROM document_parsed_fields WHERE document_id = $1`, [
                documentId,
            ]);
            await transactionalEntityManager.query(`DELETE FROM document_tables WHERE document_id = $1`, [documentId]);
            await transactionalEntityManager.query(`DELETE FROM document_field_validations WHERE document_id = $1`, [
                documentId,
            ]);

            // Soft delete the document record
            await transactionalEntityManager.softDelete(this.shipmentDocumentsRepository.target, documentId);
        });

        this.logger.log(`Replacement cleanup complete: purged + soft-deleted old document ${documentId}`);
    }

    /**
     * Flatten nested object structure (e.g., productIdentity.productName -> productIdentity.productName)
     */
    private flattenObject(obj: any, prefix = ''): Record<string, any> {
        const flattened: Record<string, any> = {};

        for (const [key, value] of Object.entries(obj)) {
            const newKey = prefix ? `${prefix}.${key}` : key;

            if (value && typeof value === 'object' && !Array.isArray(value)) {
                // Recursively flatten nested objects
                Object.assign(flattened, this.flattenObject(value, newKey));
            } else {
                flattened[newKey] = value;
            }
        }

        return flattened;
    }

    private isConfidenceMetadataObject(value: any): value is { value: any; confidence?: any; reasoning?: any } {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
        if (!Object.prototype.hasOwnProperty.call(value, 'value')) return false;
        if (!Object.prototype.hasOwnProperty.call(value, 'confidence')) return false;
        return true;
    }

    private getValueAndConfidence(
        obj: any,
        dottedPath: string,
    ): { value: any; confidence: number | null } {
        if (!obj || !dottedPath) return { value: undefined, confidence: null };

        const parts = dottedPath.split('.');
        let cur = obj;
        let confidence: number | null = null;

        for (const p of parts) {
            if (cur === null || cur === undefined) return { value: undefined, confidence };

            if (this.isConfidenceMetadataObject(cur)) {
                confidence =
                    cur.confidence !== null && cur.confidence !== undefined ? Number(cur.confidence) : confidence;
                cur = cur.value;
                if (cur === null || cur === undefined) return { value: undefined, confidence };
            }

            cur = cur[p];
        }

        if (this.isConfidenceMetadataObject(cur)) {
            confidence = cur.confidence !== null && cur.confidence !== undefined ? Number(cur.confidence) : confidence;
            return { value: cur.value, confidence };
        }

        return { value: cur, confidence };
    }

    private extractFieldKeysFromExtractedData(data: any, prefix = ''): string[] {
        const keys: string[] = [];
        if (!data || typeof data !== 'object') return keys;

        for (const [k, v] of Object.entries(data)) {
            const newKey = prefix ? `${prefix}.${k}` : k;

            if (Array.isArray(v)) {
                continue;
            }

            if (this.isConfidenceMetadataObject(v)) {
                keys.push(newKey);
                continue;
            }

            if (v && typeof v === 'object') {
                keys.push(...this.extractFieldKeysFromExtractedData(v, newKey));
                continue;
            }

            keys.push(newKey);
        }

        return keys;
    }

    private async saveParsedField(
        fieldsRepo: any,
        params: {
            documentId: string;
            fieldKey: string;
            fieldValue: any;
            confidence: number | null;
        },
    ): Promise<void> {
        const { documentId, fieldKey, fieldValue, confidence } = params;

        const record: Partial<DocumentParsedFieldEntity> = {
            documentId,
            fieldKey,
            confidence,
            page: null,
            bbox: null,
        } as any;

        if (fieldValue === null || fieldValue === undefined) {
            (record as any).valueText = null;
        } else if (typeof fieldValue === 'string') {
            (record as any).valueText = fieldValue;
            if (fieldKey.toLowerCase().includes('date') && this.isValidDate(fieldValue)) {
                (record as any).valueDate = fieldValue;
            }
        } else if (typeof fieldValue === 'number') {
            (record as any).valueNumber = fieldValue;
        } else if (typeof fieldValue === 'boolean') {
            (record as any).valueBoolean = fieldValue;
        } else {
            (record as any).valueText = JSON.stringify(fieldValue);
        }

        await fieldsRepo.save(record);
    }

    /**
     * Extract all field keys from a JSON schema recursively
     * Returns flattened field keys (e.g., metadata.product_name, metadata.batch_lot_number)
     */
    private extractSchemaFieldKeys(schema: any, prefix = ''): string[] {
        const fieldKeys: string[] = [];

        if (!schema || typeof schema !== 'object') {
            return fieldKeys;
        }

        const properties = schema.properties || {};

        for (const [key, value] of Object.entries(properties)) {
            const fieldValue = value as any;
            const newKey = prefix ? `${prefix}.${key}` : key;

            // Handle confidence_metadata pattern using allOf
            if (fieldValue && Array.isArray(fieldValue.allOf)) {
                const valueSchema = fieldValue.allOf
                    .map((x: any) => x?.properties?.value)
                    .find((x: any) => x !== undefined);

                if (valueSchema && valueSchema.type === 'object' && valueSchema.properties) {
                    fieldKeys.push(...this.extractSchemaFieldKeys(valueSchema, newKey));
                    continue;
                }

                fieldKeys.push(newKey);
                continue;
            }

            // Check if this property has nested properties (object type)
            if (fieldValue.type === 'object' && fieldValue.properties) {
                // Recursively extract nested field keys
                fieldKeys.push(...this.extractSchemaFieldKeys(fieldValue, newKey));
            } else if (fieldValue.type === 'array') {
                // Skip arrays - they are stored as tables, not individual fields
                continue;
            } else {
                // This is a leaf field (string, number, boolean, date, etc.)
                fieldKeys.push(newKey);
            }
        }

        return fieldKeys;
    }

    /**
     * Store arrays from extracted data as tables
     */
    private async storeArraysAsTables(documentId: string, data: any, parentKey?: string): Promise<void> {
        for (const [key, value] of Object.entries(data)) {
            if (Array.isArray(value) && value.length > 0) {
                const tableName = key === 'value' && parentKey ? parentKey : key;
                await this.shipmentsRepository.manager.query(
                    `INSERT INTO document_tables (document_id, name, rows) VALUES ($1,$2,$3)`,
                    [documentId, tableName, JSON.stringify(value)],
                );
                this.logger.log(`Stored table: ${tableName} with ${value.length} rows`);
            } else if (value && typeof value === 'object') {
                // Recursively check nested objects for arrays
                await this.storeArraysAsTables(documentId, value, key);
            }
        }
    }

    /**
     * Check if string is a valid date
     */
    private isValidDate(dateString: string): boolean {
        const date = new Date(dateString);
        return !isNaN(date.getTime()) && dateString.match(/^\d{4}-\d{2}-\d{2}/) !== null;
    }

    /**
     * Keep old mock processing for backward compatibility (can be used as fallback)
     */
    private async processMockDocument(shipmentId: string, documentId: string, documentType: string): Promise<void> {
        const doc = await this.shipmentDocumentsRepository.findOne({ where: { id: documentId } as any });
        if (!doc) return;

        const parsed = this.docService.generateMockParsed(documentType);

        // Update checklist item status
        await this.shipmentsRepository.manager.query(
            `UPDATE shipment_checklist_items
             SET status = $1, document_id = $2, updated_at = now()
             WHERE shipment_id = $3 AND document_type = $4`,
            [this.isArchivedType(documentType) ? 'Uploaded' : 'Parsed', doc.id, shipmentId, documentType],
        );

        // Persist parsed fields and tables (simple) for the mock
        if (!this.isArchivedType(documentType)) {
            const fieldsRepo = this.shipmentDocumentsRepository.manager.getRepository(DocumentParsedFieldEntity);
            for (const [key, value] of Object.entries(parsed)) {
                if (Array.isArray(value)) continue;
                if (value && typeof value === 'object') continue; // keep flat-only for mock
                const record: Partial<DocumentParsedFieldEntity> = { documentId: doc.id, fieldKey: key } as any;
                if (typeof value === 'string') (record as any).valueText = value;
                else if (typeof value === 'number') (record as any).valueNumber = value;
                else if (typeof value === 'boolean') (record as any).valueBoolean = value;
                if (key.toLowerCase().includes('date') && typeof value === 'string') {
                    (record as any).valueDate = value as any;
                }

                // No field-level confidence - only document-level confidence is used
                (record as any).confidence = null;

                await fieldsRepo.save(record);
            }

            // Save table-like data (arrays of objects)
            const tableFields = ['resultsTable', 'manufacturingSteps', 'testsPerformed'];
            for (const tableName of tableFields) {
                const tableData = (parsed as any)[tableName] as Array<any> | undefined;
                if (tableData && Array.isArray(tableData) && tableData.length > 0) {
                    await this.shipmentsRepository.manager.query(
                        `INSERT INTO document_tables (document_id, name, rows) VALUES ($1,$2,$3)`,
                        [doc.id, tableName, JSON.stringify(tableData)],
                    );
                }
            }
        }

        await this.updateProgress(shipmentId);

        await this.appendShipmentActivity({
            shipmentId,
            name: this.getActivityDisplayNameForDocumentType(documentType),
            status: this.isArchivedType(documentType) ? 'UPLOADED' : 'COMPLETED',
            executedBy: (doc as any).uploadedBy || null,
            completedAt: new Date(),
            storageUri: (doc as any).storageUri || null,
        });
    }

    async listParsedFields(docId: string, user?: any): Promise<any> {
        // Check access (helper handles user validation internally)
        await this.checkShipmentAccessForDocument(docId, user, CaslAction.Read);

        const repo = this.shipmentDocumentsRepository.manager.getRepository(DocumentParsedFieldEntity);
        const rows = await repo.find({ where: { documentId: docId } as any });
        return rows; // Return directly, interceptor will wrap it
    }

    async reprocessDocument(docId: string, user?: any): Promise<any> {
        // Check access and get document in one call
        const result = await this.checkShipmentAccessForDocument(docId, user, CaslAction.Update);
        const doc = result.document;

        // Check if already has parsed fields
        const repo = this.shipmentDocumentsRepository.manager.getRepository(DocumentParsedFieldEntity);
        const existingFields = await repo.find({ where: { documentId: docId } as any });

        // Delete existing fields if any
        if (existingFields.length > 0) {
            await repo.delete({ documentId: docId } as any);
        }

        // Generate mock data
        const parsed = this.docService.generateMockParsed(doc.type);

        // Persist parsed fields (same logic as in processAndStoreDocument)
        if (!this.isArchivedType(doc.type)) {
            for (const [key, value] of Object.entries(parsed)) {
                if (Array.isArray(value)) continue;
                if (value && typeof value === 'object') continue;
                const record: Partial<DocumentParsedFieldEntity> = { documentId: doc.id, fieldKey: key } as any;
                if (typeof value === 'string') (record as any).valueText = value;
                else if (typeof value === 'number') (record as any).valueNumber = value;
                else if (typeof value === 'boolean') (record as any).valueBoolean = value;
                if (key.toLowerCase().includes('date') && typeof value === 'string') {
                    (record as any).valueDate = value as any;
                }

                // No field-level confidence - only document-level confidence is used
                (record as any).confidence = null;

                await repo.save(record);
            }

            // Update document status with mock document-level confidence
            await this.shipmentDocumentsRepository.update(
                { id: docId } as any,
                {
                    parsedAt: new Date(),
                    parseStatus: 'Parsed',
                    confidence: 0.85 + Math.random() * 0.15, // Mock document-level confidence (85-100%)
                } as any,
            );
        }

        return { success: true, fieldsGenerated: Object.keys(parsed).length }; // Return directly
    }

    async acceptOrEditField(
        docId: string,
        fieldKey: string,
        body: { valueText?: string; valueNumber?: number; valueBoolean?: boolean; valueDate?: string },
        user?: any,
    ): Promise<any> {
        // Check access (helper handles user validation internally)
        await this.checkShipmentAccessForDocument(docId, user, CaslAction.Update);

        const repo = this.shipmentDocumentsRepository.manager.getRepository(DocumentParsedFieldEntity);
        const existing = await repo.findOne({ where: { documentId: docId, fieldKey } as any });
        if (!existing) {
            // create if missing
            const newRow = repo.create({ documentId: docId, fieldKey } as any);
            await repo.save(newRow);
        }
        await repo.update(
            { documentId: docId, fieldKey } as any,
            {
                isAccepted: true as any,
                acceptedValueText: body.valueText as any,
                acceptedValueNumber: body.valueNumber as any,
                acceptedValueBoolean: body.valueBoolean as any,
                acceptedValueDate: (body.valueDate as any) || (undefined as any),
            } as any,
        );
        const updated = await repo.findOne({ where: { documentId: docId, fieldKey } as any });
        const doc = await this.shipmentDocumentsRepository.findOne({ where: { id: docId } as any });
        if (doc) {
            await this.updateProgress((doc as any).shipmentId);

            await this.appendShipmentActivity({
                shipmentId: (doc as any).shipmentId,
                name: `${this.getActivityDisplayNameForDocumentType((doc as any).type)} reviewed`,
                status: 'COMPLETED',
                executedBy: user?.id || null,
                completedAt: new Date(),
                storageUri: (doc as any).storageUri || null,
            });
        }
        return updated; // Return directly
    }

    async bulkAcceptFields(docId: string, user?: any): Promise<any> {
        // Check access (helper handles user validation internally)
        await this.checkShipmentAccessForDocument(docId, user, CaslAction.Update);

        const repo = this.shipmentDocumentsRepository.manager.getRepository(DocumentParsedFieldEntity);
        const fields = await repo.find({ where: { documentId: docId } as any });

        for (const field of fields) {
            await repo.update(
                { documentId: docId, fieldKey: field.fieldKey } as any,
                {
                    isAccepted: true as any,
                    acceptedValueText: field.valueText as any,
                    acceptedValueNumber: field.valueNumber as any,
                    acceptedValueBoolean: field.valueBoolean as any,
                    acceptedValueDate: field.valueDate as any,
                } as any,
            );
        }

        // Mark Review step complete and update checklist
        const doc = await this.shipmentDocumentsRepository.findOne({ where: { id: docId } as any });
        if (doc) {
            // Update checklist item to Reviewed status
            await this.shipmentsRepository.manager.query(
                `UPDATE shipment_checklist_items
                 SET status = 'Reviewed', updated_at = now()
                 WHERE document_id = $1`,
                [docId],
            );

            await this.updateProgress((doc as any).shipmentId);
        }

        return { accepted: fields.length }; // Return directly
    }

    async bulkUpdateAndAcceptFields(
        docId: string,
        fieldsData: Array<{
            fieldKey: string;
            valueText?: string;
            valueNumber?: number;
            valueBoolean?: boolean;
            valueDate?: string;
        }>,
        tablesData?: Array<{
            tableName: string;
            rows: Record<string, any>[];
        }>,
        user?: any,
    ): Promise<any> {
        // Check access (helper handles user validation internally)
        await this.checkShipmentAccessForDocument(docId, user, CaslAction.Update);

        const repo = this.shipmentDocumentsRepository.manager.getRepository(DocumentParsedFieldEntity);
        const tableRepo = this.shipmentDocumentsRepository.manager.getRepository(DocumentTableEntity);

        // Update all fields in a single transaction
        for (const fieldData of fieldsData) {
            const existing = await repo.findOne({ where: { documentId: docId, fieldKey: fieldData.fieldKey } as any });
            if (!existing) {
                // Create if missing
                const newRow = repo.create({ documentId: docId, fieldKey: fieldData.fieldKey } as any);
                await repo.save(newRow);
            }

            // Build update object - only include fields that have values
            const updateData: any = { isAccepted: true };

            // Store both typed value AND text representation for display
            if (fieldData.valueText !== undefined) {
                updateData.acceptedValueText = fieldData.valueText;
            }
            if (fieldData.valueNumber !== undefined) {
                updateData.acceptedValueNumber = fieldData.valueNumber;
                updateData.acceptedValueText = String(fieldData.valueNumber); // Also store as text for display
            }
            if (fieldData.valueBoolean !== undefined) {
                updateData.acceptedValueBoolean = fieldData.valueBoolean;
                updateData.acceptedValueText = String(fieldData.valueBoolean); // Also store as text for display
            }
            if (fieldData.valueDate !== undefined) {
                updateData.acceptedValueDate = fieldData.valueDate;
                updateData.acceptedValueText = fieldData.valueDate; // Also store as text for display (already a string)
            }

            // Update with accepted values
            await repo.update({ documentId: docId, fieldKey: fieldData.fieldKey } as any, updateData);
        }

        // Update tables if provided
        if (tablesData && tablesData.length > 0) {
            for (const tableData of tablesData) {
                // Find existing table by document ID and table name
                const existingTable = await tableRepo.findOne({
                    where: { documentId: docId, name: tableData.tableName } as any,
                });

                if (existingTable) {
                    // Update existing table with new rows and mark as accepted
                    await tableRepo.update(
                        { id: existingTable.id } as any,
                        {
                            rows: tableData.rows,
                            isAccepted: true,
                            updatedAt: new Date(),
                        } as any,
                    );
                } else {
                    // Create new table entry if it doesn't exist
                    const newTable = tableRepo.create({
                        documentId: docId,
                        name: tableData.tableName,
                        rows: tableData.rows,
                        isAccepted: true,
                    } as any);
                    await tableRepo.save(newTable);
                }
            }
        }

        const doc = await this.shipmentDocumentsRepository.findOne({ where: { id: docId } as any });
        if (doc) {
            // Update checklist item status to 'Reviewed'
            await this.shipmentsRepository.manager.query(
                `UPDATE shipment_checklist_items
                 SET status = 'Reviewed', updated_at = now()
                 WHERE document_id = $1`,
                [docId],
            );
            await this.updateProgress((doc as any).shipmentId);

            await this.appendShipmentActivity({
                shipmentId: (doc as any).shipmentId,
                name: `${this.getActivityDisplayNameForDocumentType((doc as any).type)} reviewed`,
                status: 'COMPLETED',
                executedBy: user?.id || null,
                completedAt: new Date(),
                storageUri: (doc as any).storageUri || null,
            });
        }

        // Fetch and return the updated fields and tables
        const updatedFields = await repo.find({ where: { documentId: docId } as any });
        const updatedTables = await tableRepo.find({ where: { documentId: docId } as any });

        return {
            accepted: fieldsData.length,
            updatedFields: updatedFields,
            updatedTables: updatedTables,
            tablesUpdated: tablesData?.length || 0,
        };
    }

    private isArchivedType(documentType: string): boolean {
        return (
            documentType === 'ExecutedBatchRecord' ||
            // documentType === 'PhysicalInspectionPhoto' ||
            documentType === 'DataLoggerReport' ||
            documentType === 'CertificateOfCalibration'
        );
    }

    private async seedChecklist(shipmentId: string): Promise<void> {
        const items = [
            {
                documentType: 'ReceivingInspectionForm',
                label: 'Warehouse Receiving Report',
                required: true,
                archiveOnly: false,
                order: 1,
            },
            {
                documentType: 'CertificateOfAnalysis',
                label: 'Certificate of Analysis',
                required: true,
                archiveOnly: false,
                order: 2,
            },
            {
                documentType: 'CertificateOfConformance',
                label: 'Certificate of Conformance',
                required: false,
                archiveOnly: false,
                order: 3,
            },
            {
                documentType: 'CertificateOfManufacture',
                label: 'Certificate of Manufacture',
                required: false,
                archiveOnly: false,
                order: 4,
            },
            {
                documentType: 'BatchCertificate',
                label: 'Batch Certificate',
                required: true,
                archiveOnly: false,
                order: 5,
            },
            {
                documentType: 'LabReport',
                label: 'Lab Report (if testing required)',
                required: false,
                archiveOnly: false,
                order: 6,
            },
            {
                documentType: 'ExecutedBatchRecord',
                label: 'Executed Batch Record',
                required: false,
                archiveOnly: true,
                order: 7,
            },
            {
                documentType: 'DataLoggerReport',
                label: 'Temperature Data Logger',
                required: false,
                archiveOnly: true,
                order: 8,
            },
            {
                documentType: 'CertificateOfCalibration',
                label: 'Certificate of Calibration',
                required: false,
                archiveOnly: true,
                order: 9,
            },
            {
                documentType: 'PhysicalInspectionPhoto',
                label: 'Physical Inspection Photos',
                required: false,
                archiveOnly: false,
                order: 10,
            },
            {
                documentType: 'PhysicalInspectionChecklist',
                label: 'Physical Inspection Checklist (QR-014)',
                required: false,
                archiveOnly: false,
                order: 11,
            },
        ];

        for (const item of items) {
            await this.shipmentsRepository.manager.query(
                `INSERT INTO shipment_checklist_items (shipment_id, document_type, label, is_required, is_archive_only, item_order, status)
                 VALUES ($1, $2, $3, $4, $5, $6, 'Pending')`,
                [shipmentId, item.documentType, item.label, item.required, item.archiveOnly, item.order],
            );
        }
    }

    private getActivityDisplayNameForDocumentType(documentType: string): string {
        const checklistItems = [
            { documentType: 'ReceivingInspectionForm', label: 'Warehouse Receiving Report' },
            { documentType: 'CertificateOfAnalysis', label: 'Certificate of Analysis' },
            { documentType: 'CertificateOfConformance', label: 'Certificate of Conformance' },
            { documentType: 'CertificateOfManufacture', label: 'Certificate of Manufacture' },
            { documentType: 'BatchCertificate', label: 'Batch Certificate' },
            { documentType: 'LabReport', label: 'Lab Report (if testing required)' },
            { documentType: 'ExecutedBatchRecord', label: 'Executed Batch Record' },
            { documentType: 'DataLoggerReport', label: 'Temperature Data Logger' },
            { documentType: 'CertificateOfCalibration', label: 'Certificate of Calibration' },
            { documentType: 'PhysicalInspectionPhoto', label: 'Physical Inspection Photos' },
            { documentType: 'PhysicalInspectionChecklist', label: 'Physical Inspection Checklist (QR-014)' },
        ];

        const found = checklistItems.find((i) => i.documentType === documentType);
        return found?.label || documentType;
    }

    private async appendShipmentActivity(options: {
        shipmentId: string;
        name: string;
        status: string;
        executedBy?: string | null;
        completedAt?: Date | null;
        storageUri?: string | null;
    }): Promise<void> {
        const { shipmentId, name, status, executedBy, completedAt, storageUri } = options;

        const nextOrderRows: Array<{ next_order: number }> = await this.shipmentsRepository.manager.query(
            `SELECT COALESCE(MAX(step_order), 0) + 1 as next_order FROM shipment_steps WHERE shipment_id = $1`,
            [shipmentId],
        );
        const nextOrder = Number(nextOrderRows?.[0]?.next_order) || 1;

        await this.shipmentsRepository.manager.query(
            `INSERT INTO shipment_steps (shipment_id, name, status, step_order, completed_at, storage_uri, executed_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
                shipmentId,
                name,
                status,
                nextOrder,
                completedAt ?? null,
                storageUri ?? null,
                executedBy || null,
            ],
        );
    }

    async listShipmentActivity(shipmentId: string, user?: any): Promise<any> {
        if (user?.id && user?.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const rows: Array<{
            id: string;
            name: string;
            status: string;
            order: number;
            completedAt: string | null;
            createdAt: string;
            storageUri: string | null;
            executedBy: string | null;
            executedByEmail: string | null;
            executedByName: string | null;
        }> = await this.shipmentsRepository.manager.query(
            `SELECT s.id,
                    s.name,
                    s.status,
                    s.step_order as "order",
                    s.completed_at as "completedAt",
                    s.created_at as "createdAt",
                    s.storage_uri as "storageUri",
                    s.executed_by as "executedBy",
                    u.email as "executedByEmail",
                    u.email as "executedByName"
             FROM shipment_steps s
             LEFT JOIN users u ON u.id = s.executed_by
             WHERE s.shipment_id = $1
             ORDER BY s.step_order ASC`,
            [shipmentId],
        );

        const data = await Promise.all(
            rows.map(async (r) => {
                const signedUrl = r.storageUri ? await this.s3Service.getSignedDownloadUrl(r.storageUri, 3600) : null;
                return {
                    ...r,
                    signedUrl: signedUrl || null,
                };
            }),
        );

        return data;
    }

    /**
     * Check if a PDF with the given name already exists in shipment_steps
     * Returns the storage URI and signed download URL if found
     */
    async getExistingGeneratedPdf(
        shipmentId: string,
        pdfName: string,
        user?: any,
    ): Promise<{ exists: boolean; storageUri?: string; downloadUrl?: string; createdAt?: string }> {
        if (user?.id && user?.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const rows: Array<{
            storage_uri: string | null;
            created_at: string;
        }> = await this.shipmentsRepository.manager.query(
            `SELECT storage_uri, created_at
             FROM shipment_steps
             WHERE shipment_id = $1 AND name = $2 AND status = 'COMPLETED'
             ORDER BY created_at DESC
             LIMIT 1`,
            [shipmentId, pdfName],
        );

        if (!rows || rows.length === 0 || !rows[0].storage_uri) {
            return { exists: false };
        }

        const storageUri = rows[0].storage_uri;
        const downloadUrl = await this.s3Service.getSignedDownloadUrl(storageUri, 3600);

        return {
            exists: true,
            storageUri,
            downloadUrl,
            createdAt: rows[0].created_at,
        };
    }

    private async createShipmentStepForGeneratedPdf(options: {
        shipmentId: string;
        name: string;
        pdfBuffer: Buffer;
        executedBy?: string | null;
        keySuffix?: string;
    }): Promise<void> {
        const { shipmentId, name, pdfBuffer, executedBy, keySuffix } = options;

        const safeName = name.toLowerCase().replaceAll(' ', '-').replaceAll('\t', '-').replaceAll('\n', '-');
        const ts = Date.now();
        const suffix = keySuffix ? `-${keySuffix}` : '';
        const key = `shipments/${shipmentId}/generated-pdfs/${safeName}/${ts}${suffix}.pdf`;

        const { storageUri } = await this.s3Service.uploadPdfBuffer({
            key,
            buffer: pdfBuffer,
            metadata: {
                shipmentId,
                generatedStepName: name,
                executedBy: executedBy || '',
            },
        });

        await this.appendShipmentActivity({
            shipmentId,
            name,
            status: 'COMPLETED',
            executedBy: executedBy || null,
            completedAt: new Date(),
            storageUri,
        });
    }

    private async updateProgress(shipmentId: string): Promise<void> {
        const rows: Array<{ status: string; is_required: boolean }> = await this.shipmentsRepository.manager.query(
            `SELECT status, is_required FROM shipment_checklist_items WHERE shipment_id=$1`,
            [shipmentId],
        );
        if (!rows.length) return;

        // Calculate based on required items (must be completed) + optional items count towards bonus
        const requiredItems = rows.filter((r) => r.is_required);
        const optionalItems = rows.filter((r) => !r.is_required);

        const requiredCompleted = requiredItems.filter(
            (r) => r.status === 'Parsed' || r.status === 'Reviewed' || r.status === 'Uploaded',
        ).length;
        const optionalCompleted = optionalItems.filter(
            (r) => r.status === 'Parsed' || r.status === 'Reviewed' || r.status === 'Uploaded',
        ).length;

        // Required items are 70% of progress, optional are 30%
        const requiredPercent = requiredItems.length > 0 ? (requiredCompleted / requiredItems.length) * 70 : 70;
        const optionalPercent = optionalItems.length > 0 ? (optionalCompleted / optionalItems.length) * 30 : 0;

        const percent = Math.round(requiredPercent + optionalPercent);
        await this.shipmentsRepository.update({ id: shipmentId } as any, { progressPercent: percent } as any);
    }

    async listSteps(shipmentId: string, user?: any): Promise<any> {
        // Check if user has access to this shipment
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        return [];
    }


    /**
     * Format field key for display: convert "metadata.analysis_date" to "Metadata - Analysis Date"
     * Also handles camelCase: "supplierBatchNumber" to "Supplier Batch Number"
     */
    private formatFieldKey(fieldKey: string): string {
        if (!fieldKey) return '';

        // Split by dots to handle nested keys
        const parts = fieldKey.split('.');

        // Format each part: handle both snake_case and camelCase
        const formattedParts = parts.map((part) => {
            // First, split by underscores
            const underscoreParts = part.split('_');

            // Then handle camelCase within each part
            const formattedWords = underscoreParts.flatMap((word) => {
                // Split camelCase: "supplierBatchNumber" -> ["supplier", "Batch", "Number"]
                return word.replace(/([a-z])([A-Z])/g, '$1 $2').split(' ');
            });

            // Capitalize first letter of each word
            return formattedWords.map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');
        });

        // Join parts with " - " to show hierarchy
        return formattedParts.join(' - ');
    }

    async exportCsv(shipmentId: string, user?: any): Promise<any> {
        // Check if user has access to this shipment
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        // Allow export only if progress is 100% (all required documents are reviewed)
        const shipment = await this.shipmentsRepository.findOne({ where: { id: shipmentId } as any });
        if (!shipment) {
            throw new BadRequestException('Shipment not found');
        }

        if (!shipment.customer) {
            throw new BadRequestException('Shipment does not have a customer assigned');
        }

        const progressPercent = (shipment as any).progressPercent || 0;
        if (progressPercent < 100) {
            throw new BadRequestException(
                `Export not available. Current progress: ${progressPercent}%. Please complete all required documents.`,
            );
        }

        // Get all documents and their fields (excluding failed and replaced documents)
        const docs: Array<{ id: string; type: string; filename: string; confidence: number | null }> =
            await this.shipmentDocumentsRepository.manager.query(
                `SELECT id, type, filename, confidence FROM shipment_documents
                 WHERE shipment_id=$1
                   AND (parse_status IS NULL OR parse_status != 'Failed')
                   AND replaced_by_id IS NULL
                 ORDER BY created_at`,
                [shipmentId],
            );

        // Build comprehensive CSV with structured data based on new schemas
        const csvRows: string[] = [];

        // Header row
        csvRows.push(
            ['Document Type', 'Document Filename', 'Field Path', 'Field Value', 'Confidence', 'Is Accepted'].join(','),
        );

        for (const doc of docs) {
            // Use document-level confidence for all fields from this document
            const docConfidence = doc.confidence ? (doc.confidence * 100).toFixed(2) + '%' : '';

            // Get all fields for this document
            const fields: Array<{
                field_key: string;
                value_text: string;
                value_number: number;
                value_boolean: boolean;
                value_date: string;
                accepted_value_text: string;
                accepted_value_number: number;
                accepted_value_boolean: boolean;
                accepted_value_date: string;
                is_accepted: boolean;
            }> = await this.shipmentDocumentsRepository.manager.query(
                `SELECT field_key,
                        value_text, value_number, value_boolean, value_date,
                        accepted_value_text, accepted_value_number, accepted_value_boolean, accepted_value_date,
                        is_accepted
                 FROM document_parsed_fields
                 WHERE document_id=$1
                 ORDER BY created_at ASC, field_key ASC`,
                [doc.id],
            );

            this.logger.log(`\n📋 Found ${fields.length} parsed fields in document:`);
            fields.forEach((f, idx) => {
                const value = f.value_text || f.value_number || f.value_date;
                this.logger.log(`   ${idx + 1}. "${f.field_key}" = "${value}"`);
            });

            // Get parsed tables for this document
            const tables: Array<{
                name: string;
                rows: any;
            }> = await this.shipmentDocumentsRepository.manager.query(
                `SELECT name, rows FROM document_tables WHERE document_id=$1`,
                [doc.id],
            );

            this.logger.log(`\n📊 Found ${tables.length} parsed tables in document:`);
            tables.forEach((t, idx) => {
                const rowCount = Array.isArray(t.rows) ? t.rows.length : 0;
                this.logger.log(`   ${idx + 1}. "${t.name}" with ${rowCount} rows`);
            });

            // Add field rows
            for (const field of fields) {
                const value = field.is_accepted
                    ? (field.accepted_value_text ??
                        field.accepted_value_number ??
                        field.accepted_value_boolean ??
                        field.accepted_value_date)
                    : (field.value_text ?? field.value_number ?? field.value_boolean ?? field.value_date);

                // Skip null, undefined, and empty values
                if (!value || value === '' || value === 'null' || value === 'undefined') {
                    continue;
                }

                // Convert to string and check if it's meaningful
                const valueStr = String(value).trim();

                // Skip if empty, null string, or undefined string
                if (!valueStr || valueStr === '' || valueStr === 'null' || valueStr === 'undefined') {
                    continue;
                }

                const isAccepted = field.is_accepted ? 'Yes' : 'No';

                csvRows.push(
                    [
                        this.escapeCsvValue(doc.type),
                        this.escapeCsvValue(doc.filename),
                        this.escapeCsvValue(this.formatFieldKey(field.field_key)),
                        this.escapeCsvValue(valueStr),
                        docConfidence, // Document-level confidence for all fields
                        isAccepted,
                    ].join(','),
                );
            }

            // Get tables for this document
            for (const table of tables) {
                // Add table rows (e.g., test_results from CoA)
                // Each field in each row gets its own CSV row with a clear label and value
                // Use document-level confidence for all table rows
                if (Array.isArray(table.rows) && table.rows.length > 0) {
                    if (typeof table.rows[0] === 'string') {
                        // Array of strings - validate each string individually
                        this.logger.log(`      📝 Validating ${table.rows.length} string items individually...`);
                        for (let i = 0; i < table.rows.length; i++) {
                            const item = table.rows[i];
                            if (item && item.trim()) {
                                const fieldKey = `${table.name}[${i}]`;
                                const valueStr = String(item).trim();

                                // Skip null, undefined, and empty string values
                                if (!valueStr || valueStr === 'null' || valueStr === 'undefined' || valueStr === '') {
                                    continue;
                                }

                                csvRows.push(
                                    [
                                        this.escapeCsvValue(doc.type),
                                        this.escapeCsvValue(doc.filename),
                                        this.escapeCsvValue(`${this.formatFieldKey(table.name)} - Row ${i + 1}`),
                                        this.escapeCsvValue(valueStr),
                                        docConfidence, // Document-level confidence for table rows
                                        'Yes', // Tables are auto-accepted
                                    ].join(','),
                                );
                            }
                        }
                    } else {
                        // Array of objects - validate each row individually
                        this.logger.log(`      📊 Validating ${table.rows.length} object rows individually...`);
                        for (let i = 0; i < table.rows.length; i++) {
                            const row = table.rows[i];
                            const fieldKey = `${table.name}[${i}]`;
                            const valueStr = JSON.stringify(row);

                            // Skip null, undefined, and empty string values
                            if (!valueStr || valueStr === 'null' || valueStr === 'undefined' || valueStr === '') {
                                continue;
                            }

                            csvRows.push(
                                [
                                    this.escapeCsvValue(doc.type),
                                    this.escapeCsvValue(doc.filename),
                                    this.escapeCsvValue(`${this.formatFieldKey(table.name)} - Row ${i + 1}`),
                                    this.escapeCsvValue(valueStr),
                                    docConfidence, // Document-level confidence for table rows
                                    'Yes', // Tables are auto-accepted
                                ].join(','),
                            );
                        }
                    }
                }
            }
        }

        const csv = csvRows.join('\n');
        return { csv };
    }

    /**
     * Escape CSV values to handle commas, quotes, and newlines
     */
    private escapeCsvValue(value: string): string {
        if (!value) return '';
        const stringValue = String(value);
        // If value contains comma, quote, or newline, wrap in quotes and escape internal quotes
        if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
            return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
    }

    async getChecklist(shipmentId: string, user?: any): Promise<any> {
        // Check if user has access to this shipment
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const rows = await this.shipmentsRepository.manager.query(
            `SELECT id, document_type as "documentType", label, is_required as "isRequired",
                    is_archive_only as "isArchiveOnly", status, document_id as "documentId",
                    item_order as "order"
             FROM shipment_checklist_items
             WHERE shipment_id=$1
             ORDER BY item_order`,
            [shipmentId],
        );
        return rows; // Return directly
    }

    async getDispositionRecord(shipmentId: string, user?: any): Promise<any> {
        // Check if user has access to this shipment
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const shipment = await this.shipmentsRepository.findOne({ where: { id: shipmentId } as any });
        if (!shipment) return null; // Return directly

        // Get customer name from client_information_records table
        let customerName: string | null = null;
        if (shipment.customer) {
            const client = await this.shipmentsRepository.manager.query(
                `SELECT client_name FROM client_information_records WHERE id = $1 AND deleted_at IS NULL`,
                [shipment.customer],
            );
            customerName = client[0]?.client_name || null;
        }

        // Filter out failed documents and documents that have been replaced by newer versions
        // Replaced documents (replaced_by_id IS NOT NULL) are kept for audit trail but excluded from Review Parsed Data
        const allCurrentDocuments: Array<{ id: string; type: string; filename: string; created_at: Date; testing_category?: string }> =
            await this.shipmentDocumentsRepository.manager.query(
                `SELECT id, type, filename, created_at, testing_category FROM shipment_documents
                 WHERE shipment_id=$1
                   AND (parse_status IS NULL OR parse_status != 'Failed')
                   AND replaced_by_id IS NULL
                 ORDER BY created_at`,
                [shipmentId],
            );

        // Deduplicate: when multiple documents of the same type exist without replaced_by_id links,
        // keep only the latest one and treat older ones as previous versions
        // For CertificateOfAnalysis with testingCategory, group by BOTH type and category
        const docsByTypeAndCategory = new Map<string, Array<typeof allCurrentDocuments[0]>>();
        for (const doc of allCurrentDocuments) {
            // Create a composite key: for COA with testingCategory, include it in the key
            const key = doc.type === 'CertificateOfAnalysis' && doc.testing_category
                ? `${doc.type}:${doc.testing_category}`
                : doc.type;

            if (!docsByTypeAndCategory.has(key)) {
                docsByTypeAndCategory.set(key, []);
            }
            docsByTypeAndCategory.get(key)!.push(doc);
        }

        const documents: Array<{ id: string; type: string; filename: string }> = [];
        const implicitReplacedDocs = new Map<string, Array<{ id: string; type: string; filename: string; createdAt: Date }>>();

        for (const [, typeDocs] of docsByTypeAndCategory) {
            // Latest document (by created_at) is the current one
            const latest = typeDocs[typeDocs.length - 1];
            documents.push({ id: latest.id, type: latest.type, filename: latest.filename });

            // Older documents of the same type become previous versions
            if (typeDocs.length > 1) {
                const olderDocs = typeDocs.slice(0, -1).reverse().map((d) => ({
                    id: d.id,
                    type: d.type,
                    filename: d.filename,
                    createdAt: d.created_at,
                }));
                implicitReplacedDocs.set(latest.id, olderDocs);
            }
        }

        // Get explicitly replaced documents (old versions) for each current document
        // These are documents where replaced_by_id points to one of our current documents
        const replacedDocuments: Array<{ id: string; type: string; filename: string; replaced_by_id: string; created_at: Date }> =
            await this.shipmentDocumentsRepository.manager.query(
                `SELECT id, type, filename, replaced_by_id, created_at FROM shipment_documents
                 WHERE shipment_id=$1
                   AND replaced_by_id = ANY($2)
                 ORDER BY created_at DESC`,
                [shipmentId, documents.map((d) => d.id)],
            );

        // Build map of current doc ID -> replaced docs (combining explicit and implicit replacements)
        const docIdToReplacedDocs = new Map<string, Array<{ id: string; type: string; filename: string; createdAt: Date }>>();

        // Add implicit replacements (same-type dedup)
        for (const [docId, replaced] of implicitReplacedDocs) {
            docIdToReplacedDocs.set(docId, [...replaced]);
        }

        // Add explicit replacements (replaced_by_id linked)
        for (const rd of replacedDocuments) {
            if (!docIdToReplacedDocs.has(rd.replaced_by_id)) {
                docIdToReplacedDocs.set(rd.replaced_by_id, []);
            }
            docIdToReplacedDocs.get(rd.replaced_by_id)!.push({
                id: rd.id,
                type: rd.type,
                filename: rd.filename,
                createdAt: rd.created_at,
            });
        }

        // Collect all document IDs (current + explicit replaced + implicit replaced) to fetch their fields/tables
        const implicitReplacedIds = Array.from(implicitReplacedDocs.values()).flat().map((d) => d.id);
        const allDocIds = [...documents.map((d) => d.id), ...replacedDocuments.map((d) => d.id), ...implicitReplacedIds];

        const fieldsRows: Array<any> = await this.shipmentDocumentsRepository.manager.query(
            `SELECT document_id, field_key, COALESCE(accepted_value_text, value_text) as v_text,
                    COALESCE(accepted_value_number, value_number) as v_num,
                    COALESCE(accepted_value_boolean, value_boolean) as v_bool,
                    COALESCE(accepted_value_date, value_date) as v_date
             FROM document_parsed_fields WHERE document_id = ANY($1)
             ORDER BY field_key ASC`,
            [allDocIds],
        );
        const tablesRows: Array<any> = await this.shipmentsRepository.manager.query(
            `SELECT document_id, name, rows FROM document_tables WHERE document_id = ANY($1)`,
            [allDocIds],
        );

        const docIdToFields = new Map<string, Record<string, any>>();
        for (const r of fieldsRows) {
            // Prioritize text for display (dates as "2025-01-05" instead of ISO timestamps)
            // The COALESCE in SQL already prioritizes accepted_value_* over value_*
            const val = r.v_text ?? r.v_num ?? r.v_bool ?? r.v_date ?? null;
            if (!docIdToFields.has(r.document_id)) docIdToFields.set(r.document_id, {});
            docIdToFields.get(r.document_id)![r.field_key] = val;
        }
        const docIdToTables = new Map<string, Array<any>>();
        for (const t of tablesRows) {
            if (!docIdToTables.has(t.document_id)) docIdToTables.set(t.document_id, []);
            docIdToTables.get(t.document_id)!.push({ name: t.name, rows: t.rows });
        }

        const dispositionRecord: any = {
            projectDetails: {
                projectId: shipment.shipmentRef || shipment.id,
                projectTitle: null,
                projectStatus: shipment.projectStatus || 'Draft',
                projectDueDate: null,
                assignee: { name: shipment.assigneeName || null, title: shipment.assigneeTitle || null },
            },
            productInformation: {
                customer: shipment.customer,
                customerName,
                productNameAndSize: (shipment as any).productNameAndSize || null,
                lotNumber: null,
                fabricator: (shipment as any).fabricator || null,
            },
            receivingDetails: {
                receivingDate: (shipment as any).receivingDate || null,
                receivingNumber: (shipment as any).receivingNumber || null,
                warehouse: shipment.warehouse || null,
                isDirectShipment: (shipment as any).isDirectShipment || null,
            },
            documents: [] as any[],
        };

        for (const d of documents) {
            // Build replaced documents with their fields/tables for viewing old versions
            const replacedDocs = (docIdToReplacedDocs.get(d.id) || []).map((rd) => ({
                id: rd.id,
                type: rd.type,
                filename: rd.filename,
                createdAt: rd.createdAt,
                fields: docIdToFields.get(rd.id) || {},
                tables: docIdToTables.get(rd.id) || [],
            }));

            const doc = {
                id: d.id,
                type: d.type,
                filename: d.filename,
                fields: docIdToFields.get(d.id) || {},
                tables: docIdToTables.get(d.id) || [],
                // Include replaced (old) documents for audit viewing
                replacedDocuments: replacedDocs.length > 0 ? replacedDocs : undefined,
            };
            dispositionRecord.documents.push(doc);

            // Aggregate key fields from documents into top-level sections based on new schema structure
            const fields = doc.fields;

            // Product Information from any document (supporting new schema field names)
            // CoA: metadata.batch_lot_number, metadata.product_name
            // CoM: product_identification.lot_batch_number, product_identification.product_name
            // CoC: metadata.manufacturer_lot_number, metadata.product_description
            // Batch Certificate: product_information.batch_lot_number, product_information.product_name
            // Receiving Form: product_and_package_details.batch_lot_number, product_and_package_details.item_description

            // Lot/Batch Number (from various schema paths)
            const lotNumber =
                fields['metadata.batch_lot_number'] ||
                fields['product_identification.lot_batch_number'] ||
                fields['metadata.manufacturer_lot_number'] ||
                fields['product_information.batch_lot_number'] ||
                fields['product_and_package_details.batch_lot_number'] ||
                fields['lotNumber']; // Legacy fallback

            if (lotNumber && !dispositionRecord.productInformation.lotNumber) {
                dispositionRecord.productInformation.lotNumber = lotNumber;
            }

            // Product Name (from various schema paths)
            const productName =
                fields['metadata.product_name'] ||
                fields['product_identification.product_name'] ||
                fields['metadata.product_description'] ||
                fields['product_information.product_name'] ||
                fields['product_and_package_details.item_description'] ||
                fields['productName']; // Legacy fallback

            const strengthOrSize =
                fields['product_identification.strength_potency'] ||
                fields['product_identification.package_size_type'] ||
                fields['product_information.strength_potency_dosage'] ||
                fields['product_information.package_size_quantity'] ||
                fields['strengthOrSize']; // Legacy fallback

            if (productName && !dispositionRecord.productInformation.productNameAndSize) {
                dispositionRecord.productInformation.productNameAndSize = strengthOrSize
                    ? `${productName} ${strengthOrSize}`
                    : productName;
            }

            // Manufacturer/Fabricator (from various schema paths)
            const fabricator =
                fields['manufacturing_site_information.site_name'] ||
                fields['metadata.manufacturer_name'] ||
                fields['manufacturer_information.manufacturer_name'] ||
                fields['fabricator']; // Legacy fallback

            if (fabricator && !dispositionRecord.productInformation.fabricator) {
                dispositionRecord.productInformation.fabricator = fabricator;
            }

            // Receiving Details from ReceivingInspectionForm (new schema: report_metadata, product_and_package_details, sign_off_and_verification)
            if (d.type === 'ReceivingInspectionForm') {
                const receivingDate = fields['report_metadata.date_of_receipt'] || fields['receivingDate'];
                const receivingNumber = fields['report_metadata.document_number'] || fields['receivingNumber'];
                const warehouse =
                    fields['inspection_and_condition_checks.storage_location_or_requirements'] || fields['warehouse'];

                if (receivingDate) dispositionRecord.receivingDetails.receivingDate = receivingDate;
                if (receivingNumber) dispositionRecord.receivingDetails.receivingNumber = receivingNumber;
                if (warehouse) dispositionRecord.receivingDetails.warehouse = warehouse;
            }
        }

        // Fetch quality review data
        const qualityReview = await this.qualityReviewRepository.find({
            where: { shipmentId },
        });

        // Fetch final disposition data
        const finalDisposition = await this.finalDispositionRepository.find({
            where: { shipmentId },
        });

        // Add quality review data to disposition record
        if (qualityReview && qualityReview.length > 0) {
            const qr = qualityReview[0];
            dispositionRecord.qualityReview = {
                shipmentId: qr.shipmentId,
                isPrevReviewed: qr.isPrevReviewed,
                previousReviewReference: qr.previousReviewReference,
                fabricatorDeviationNumber: qr.fabricatorDeviationNumber,
                fabricatorReworkNumber: qr.fabricatorReworkNumber,
                isFabCoaAcceptable: qr.isFabCoaAcceptable,
                isFabCocAcceptable: qr.isFabCocAcceptable,
                isBatchCertificateAcceptable: qr.isBatchCertificateAcceptable,
                isExecutedBatchRecordAcceptable: qr.isExecutedBatchRecordAcceptable,
                areWarehouseReportsAcceptable: qr.areWarehouseReportsAcceptable,
                areTempDataLoggersAcceptable: qr.areTempDataLoggersAcceptable,
                isExemptFromTesting: qr.isExemptFromTesting,
                isFullTestingRequired: qr.isFullTestingRequired,
                isAnnualConfirmatoryRequired: qr.isAnnualConfirmatoryRequired,
                isIdentityTestingRequired: qr.isIdentityTestingRequired,
                isPackagingInspectionAcceptable: qr.isPackagingInspectionAcceptable,
                createdAt: qr.createdAt,
                updatedAt: qr.updatedAt,
            };
        }

        // Add final disposition data
        if (finalDisposition && finalDisposition.length > 0) {
            const fd = finalDisposition[0];
            dispositionRecord.finalDisposition = {
                shipmentId: fd.shipmentId,
                status: fd.status,
                qtyValue: fd.qtyValue,
                qtyUnit: fd.qtyUnit,
                internalDeviationNumber: fd.internalDeviationNumber,
                testingLabDeviationNumber: fd.testingLabDeviationNumber,
                commentsRaw: fd.commentsRaw,
                totalUnitsReceived: fd.totalUnitsReceived,
                unitsForInspection: fd.unitsForInspection,
                unitsForRetains: fd.unitsForRetains,
                createdAt: fd.createdAt,
                updatedAt: fd.updatedAt,
            };
        }

        return dispositionRecord; // Return directly
    }

    // ==================== VALIDATION METHODS ====================

    /**
     * Get validation summary for a specific document
     */
    async getDocumentValidationSummary(documentId: string, user?: any) {
        this.logger.log(`Getting validation summary for document ${documentId}`);

        // Check access (helper handles user validation internally)
        await this.checkShipmentAccessForDocument(documentId, user, CaslAction.Read);

        return this.fieldValidationService.getDocumentValidationSummary(documentId);
    }

    /**
     * Get validation summary for entire shipment (all documents)
     */
    async getShipmentValidationSummary(shipmentId: string, user?: any) {
        this.logger.log(`Getting validation summary for shipment ${shipmentId}`);

        // Check if user has access to this shipment
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        return this.fieldValidationService.getShipmentValidationSummary(shipmentId);
    }

    /**
     * Manually trigger validation for a document
     * This will validate all parsed fields based on document type
     */
    async validateDocument(documentId: string, user?: any) {
        this.logger.log(`Manually triggering validation for document ${documentId}`);

        // Check access and get document in one call
        const result = await this.checkShipmentAccessForDocument(documentId, user, CaslAction.Update);
        const document = result.document;

        // Get shipment to check if product is linked
        const shipment = await this.shipmentsRepository.findOne({
            where: { id: document.shipmentId } as any,
        });

        // Auto-link product if shipment doesn't have one yet
        if (shipment && !(shipment as any).productId) {
            this.logger.log(`\n🔗 No product linked to shipment - attempting auto-link...`);
            await this.autoLinkProductFromReceivingReport(document.shipmentId, documentId);
        }

        // Get parsed fields for this document
        // Prioritize accepted values over original extracted values
        const fields = await this.shipmentsRepository.manager.query(
            `SELECT 
                field_key,
                COALESCE(accepted_value_text, value_text) as value_text,
                COALESCE(accepted_value_number, value_number) as value_number,
                COALESCE(accepted_value_date, value_date) as value_date
             FROM document_parsed_fields
             WHERE document_id = $1`,
            [documentId],
        );

        this.logger.log(`\n📋 Found ${fields.length} parsed fields in document:`);
        fields.forEach((f, idx) => {
            const value = f.value_text || f.value_number || f.value_date;
            this.logger.log(`   ${idx + 1}. "${f.field_key}" = "${value}"`);
        });

        // Get parsed tables for this document
        const tables = await this.shipmentsRepository.manager.query(
            `SELECT 
                name,
                rows
             FROM document_tables
             WHERE document_id = $1`,
            [documentId],
        );

        this.logger.log(`\n📊 Found ${tables.length} parsed tables in document:`);
        tables.forEach((t, idx) => {
            const rowCount = Array.isArray(t.rows) ? t.rows.length : 0;
            this.logger.log(`   ${idx + 1}. "${t.name}" with ${rowCount} rows`);
        });

        // Clear existing validations
        await this.fieldValidationService.clearDocumentValidations(documentId);

        // Map field keys to validation types based on document type
        const validationMap = this.getValidationMapForDocumentType(document.type);

        this.logger.log(`\n🗺️  Validation map for document type "${document.type}":`);
        Object.entries(validationMap).forEach(([key, type]) => {
            this.logger.log(`   "${key}" → ${type}`);
        });

        let validationCount = 0;

        // Document-level validations (run once)
        if (document.type === 'CertificateOfAnalysis' || document.type === 'COA') {
            const hasTestResultsTable = (tables || []).some((t: any) => t?.name === 'test_results' && Array.isArray(t.rows) && t.rows.length > 0);
            if (hasTestResultsTable) {
                try {
                    await this.fieldValidationService.validateField(
                        documentId,
                        'test_results',
                        '',
                        ValidationType.TEST_RESULTS_REQUIREMENTS_COUNT,
                    );
                    validationCount++;
                } catch (error) {
                    this.logger.error(`Validation error for test_results (document-level):`, error);
                }
            }


            const hasTestingLaboratoryValue = (fields || []).some((f: any) => {
                const key = String(f?.field_key || '');
                if (key.includes('testing_laboratory_address')) return false;
                if (!key.includes('testing_laboratory')) return false;
                const value = f?.value_text || f?.value_number || f?.value_date;
                return value !== null && value !== undefined && String(value).trim().length > 0;
            });

            if (!hasTestingLaboratoryValue) {
                try {
                    await this.fieldValidationService.validateField(
                        documentId,
                        'testing_laboratory',
                        '',
                        ValidationType.TESTING_LABORATORY_MATCH,
                    );
                    validationCount++;
                } catch (error) {
                    this.logger.error(`Validation error for testing_laboratory (document-level):`, error);
                }
            }

            const hasTestingLaboratoryAddressValue = (fields || []).some((f: any) => {
                const key = String(f?.field_key || '');
                if (!key.includes('testing_laboratory_address')) return false;
                const value = f?.value_text || f?.value_number || f?.value_date;
                return value !== null && value !== undefined && String(value).trim().length > 0;
            });

            if (!hasTestingLaboratoryAddressValue) {
                try {
                    await this.fieldValidationService.validateField(
                        documentId,
                        'testing_laboratory_address',
                        '',
                        ValidationType.TESTING_LABORATORY_ADDRESS_MATCH,
                    );
                    validationCount++;
                } catch (error) {
                    this.logger.error(`Validation error for testing_laboratory_address (document-level):`, error);
                }
            }

            // Validate finished product specification document matches specifications table
            try {
                await this.fieldValidationService.validateField(
                    documentId,
                    'test_results',
                    '',
                    ValidationType.FINISHED_PRODUCT_SPEC_MATCH,
                );
                validationCount++;
            } catch (error) {
                this.logger.error(`Validation error for finished_product_spec_match (document-level):`, error);
            }
        }
        // Physical Inspection Checklist: expiry_date_shown is inside the inspection_details table (document_tables)
        // Validate expiry_date_shown from rows where container_type is Primary (case-insensitive)
        if (document.type === 'PhysicalInspectionChecklist') {
            try {
                const unwrapConfidenceValue = (v: any) => {
                    if (v && typeof v === 'object' && !Array.isArray(v) && Object.prototype.hasOwnProperty.call(v, 'value')) {
                        return (v as any).value;
                    }
                    return v;
                };

                const inspectionTable = (tables || []).find(
                    (t: any) => String(t?.name || '').toLowerCase() === 'inspection_details',
                );

                const rows: any[] = Array.isArray(inspectionTable?.rows) ? inspectionTable.rows : [];
                const primaryRows = rows
                    .map((row, index) => ({ row, index }))
                    .filter(({ row }) => {
                        const ct = unwrapConfidenceValue(row?.container_type ?? row?.containerType);
                        return String(ct || '').trim().toLowerCase() === 'primary';
                    });

                if (primaryRows.length === 0) {
                    this.logger.log('⏭️  PhysicalInspectionChecklist: no Primary row found in inspection_details table (skipped expiry_date_shown validation)');
                } else {
                    for (const { row, index } of primaryRows) {
                        const expiryShown = unwrapConfidenceValue(row?.expiry_date_shown ?? row?.expiryDateShown);

                        // IMPORTANT: store validations against the row-level key so the frontend table
                        // row highlighting/messages can surface issues without needing per-cell rendering.
                        const fieldKey = `inspection_details[${index}]`;
                        await this.fieldValidationService.validateField(
                            documentId,
                            fieldKey,
                            expiryShown,
                            ValidationType.EXPIRY_DATE_SHOWN,
                        );
                        validationCount++;
                    }
                }
            } catch (error) {
                this.logger.error('PhysicalInspectionChecklist: expiry_date_shown validation failed:', error);
            }
        }

        // Run validations for each field
        // Track which validation types have already passed to avoid duplicate warnings
        // from multiple fields that map to the same validation (e.g. lot_number + metadata.batch_lot_number)
        const passedValidationTypes = new Set<ValidationType>();
        this.logger.log(`\n🔍 Checking which fields have validations...`);
        for (const field of fields) {
            const validationType = validationMap[field.field_key];

            if (validationType) {
                // If this validation type already passed for another field, skip to avoid stale warnings
                if (passedValidationTypes.has(validationType)) {
                    this.logger.log(`   ⏭️  "${field.field_key}" → skipped (${validationType} already passed for another field)`);
                    continue;
                }

                this.logger.log(`   ✅ "${field.field_key}" → will validate as ${validationType}`);
                const value = field.value_text || field.value_number || field.value_date;
                const isSpecField =
                    field.field_key.includes('specification_number') ||
                    field.field_key.includes('specification_revision');

                if (value || isSpecField) {
                    try {
                        const result = await this.fieldValidationService.validateField(
                            documentId,
                            field.field_key,
                            value ?? '',
                            validationType,
                        );
                        validationCount++;
                        if (result.isValid) {
                            passedValidationTypes.add(validationType);
                        }
                    } catch (error) {
                        // TODO: Revisit this - should we abort validation for the whole document if one field fails?
                        // For now, we log the error and continue with other fields.
                        this.logger.error(`Validation error for ${field.field_key}:`, error);
                    }
                }
            } else {
                this.logger.log(`   ⏭️  "${field.field_key}" → no validation defined (skipped)`);
            }
        }

        // Run validations for tables
        this.logger.log(`\n🔍 Checking which tables have validations...`);
        for (const table of tables) {
            const validationType = validationMap[table.name];

            if (validationType) {
                this.logger.log(`   ✅ Table "${table.name}" → will validate as ${validationType}`);

                if (Array.isArray(table.rows) && table.rows.length > 0) {
                    if (typeof table.rows[0] === 'string') {
                        // Array of strings - validate each string individually
                        this.logger.log(`      📝 Validating ${table.rows.length} string items individually...`);
                        for (let i = 0; i < table.rows.length; i++) {
                            const item = table.rows[i];
                            if (item && item.trim()) {
                                const fieldKey = `${table.name}[${i}]`;
                                try {
                                    await this.fieldValidationService.validateField(
                                        documentId,
                                        fieldKey,
                                        item,
                                        validationType,
                                    );
                                    validationCount++;
                                    this.logger.log(`         ✓ Item ${i + 1}: "${item}"`);
                                } catch (error) {
                                    this.logger.error(`Validation error for ${fieldKey}:`, error);
                                }
                            }
                        }
                    } else {
                        // Array of objects - check if this is test_results for batch processing
                        if (table.name === 'test_results' && validationType === ValidationType.TEST_RESULTS_SPECIFICATION_MATCH) {
                            // Batch validate all test results in one LLM call
                            this.logger.log(`      📊 Batch validating ${table.rows.length} test results...`);
                            try {
                                const testRows = table.rows.map((row: any, i: number) => ({
                                    fieldKey: `${table.name}[${i}]`,
                                    rowJson: JSON.stringify(row),
                                }));

                                const batchResults =
                                    await this.fieldValidationService.validateTestResultsSpecificationMatchBatch(
                                        documentId,
                                        testRows,
                                        validationType,
                                    );

                                for (const [fieldKey, validationResult] of batchResults.entries()) {
                                    const match = fieldKey.match(/\[(\d+)\]$/);
                                    const rowIndex = match ? parseInt(match[1], 10) : 0;
                                    validationCount++;
                                    const status = validationResult.isValid ? '✓' : '✗';
                                    this.logger.log(
                                        `         ${status} Row ${rowIndex + 1}: ${validationResult.isValid ? 'PASS' : 'FAIL'}`,
                                    );
                                }

                                this.logger.log(`      ✅ Batch validation complete: ${Array.from(batchResults.values()).filter(r => r.isValid).length}/${batchResults.size} passed`);
                            } catch (error) {
                                this.logger.error(`Batch validation error for test_results:`, error);
                                // Fallback to individual validation
                                this.logger.log(`      ⚠️  Falling back to individual validation...`);
                                for (let i = 0; i < table.rows.length; i++) {
                                    const row = table.rows[i];
                                    const fieldKey = `${table.name}[${i}]`;
                                    try {
                                        await this.fieldValidationService.validateField(
                                            documentId,
                                            fieldKey,
                                            JSON.stringify(row),
                                            validationType,
                                        );
                                        validationCount++;
                                        this.logger.log(`         ✓ Row ${i + 1}: ${JSON.stringify(row)}`);
                                    } catch (individualError) {
                                        this.logger.error(`Validation error for ${fieldKey}:`, individualError);
                                    }
                                }
                            }
                        } else {
                            // Array of objects - validate each row individually (non-test-results or other types)
                            this.logger.log(`      📊 Validating ${table.rows.length} object rows individually...`);
                            for (let i = 0; i < table.rows.length; i++) {
                                const row = table.rows[i];
                                const fieldKey = `${table.name}[${i}]`;
                                try {
                                    await this.fieldValidationService.validateField(
                                        documentId,
                                        fieldKey,
                                        JSON.stringify(row),
                                        validationType,
                                    );
                                    validationCount++;
                                    this.logger.log(`         ✓ Row ${i + 1}: ${JSON.stringify(row)}`);
                                } catch (error) {
                                    this.logger.error(`Validation error for ${fieldKey}:`, error);
                                }
                            }
                        }
                    }
                }
            } else {
                this.logger.log(`   ⏭️  Table "${table.name}" → no validation defined (skipped)`);
            }
        }

        this.logger.log(`\n✅ Completed ${validationCount} validations for document ${documentId}`);

        return {
            message: `Validation completed for document ${documentId}`,
            validationsRun: validationCount,
            summary: await this.fieldValidationService.getDocumentValidationSummary(documentId),
        };
    }

    async validateShipment(shipmentId: string, user?: any) {
        this.logger.log(`Manually triggering validation for all documents in shipment ${shipmentId}`);

        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Update, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const docs: Array<{ id: string; parseStatus: string | null; mlJobId: string | null }> =
            await this.shipmentsRepository.manager.query(
                `SELECT id, parse_status as "parseStatus", ml_job_id as "mlJobId"
                 FROM shipment_documents
                 WHERE shipment_id = $1 AND deleted_at IS NULL AND replaced_by_id IS NULL`,
                [shipmentId],
            );

        const eligible = (docs || []).filter((d) => {
            if (!d?.id) return false;
            if (d.parseStatus === 'Archived' || d.parseStatus === 'Failed') return false;
            if (d.parseStatus === 'Pending' && d.mlJobId) return false;
            if (d.parseStatus === 'Parsing') return false;
            return true;
        });

        let validationsRun = 0;
        for (const d of eligible) {
            const result: any = await this.validateDocument(d.id, user);
            validationsRun += Number(result?.validationsRun || 0);
        }

        return {
            message: `Validation completed for shipment ${shipmentId}`,
            documentsValidated: eligible.length,
            validationsRun,
        };
    }

    /**
     * Check if document can be accepted (no blocking validation errors)
     */
    async canAcceptDocument(documentId: string, user?: any) {
        this.logger.log(`Checking if document ${documentId} can be accepted`);

        // Check access (helper handles user validation internally)
        await this.checkShipmentAccessForDocument(documentId, user, CaslAction.Read);

        return this.fieldValidationService.canAcceptDocument(documentId);
    }

    /**
     * Check if shipment can be exported (no blocking validation errors)
     */
    async canExportShipment(shipmentId: string, user?: any) {
        this.logger.log(`Checking if shipment ${shipmentId} can be exported`);

        // Check if user has access to this shipment
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        return this.fieldValidationService.canExportShipment(shipmentId);
    }

    /**
     * Helper: Map field keys to validation types based on document type
     */
    private getValidationMapForDocumentType(documentType: string): Record<string, ValidationType> {
        // Common product name validations
        // Note: SHIPMENT_PRODUCT_CONSISTENCY checks if product matches shipment's linked product
        // This runs AFTER the first document auto-links a product to the shipment
        const commonValidations: Record<string, ValidationType> = {
            'metadata.product_name': ValidationType.SHIPMENT_PRODUCT_CONSISTENCY,
            product_name: ValidationType.SHIPMENT_PRODUCT_CONSISTENCY,
            'product_and_package_details.product_name': ValidationType.SHIPMENT_PRODUCT_CONSISTENCY,
        };

        // Receiving Report specific validations
        if (documentType === 'ReceivingInspectionForm' || documentType === 'ReceivingReport') {
            return {
                ...commonValidations,
                // Carrier validations (multiple possible field names from ML)
                carrier_name: ValidationType.CARRIER_APPROVAL,
                'carrier_transport_details.carrier_name': ValidationType.CARRIER_APPROVAL,
                'shipment_transport_information.carrier_transport_details': ValidationType.CARRIER_APPROVAL,

                // Package size validations
                package_size: ValidationType.PACKAGE_SIZE_MATCH,
                'product_and_package_details.package_size': ValidationType.PACKAGE_SIZE_MATCH,
                'product_and_package_details.pack_quantity': ValidationType.PACKAGE_SIZE_MATCH,
                'product_and_package_details.packaging_type_count': ValidationType.PACKAGE_SIZE_MATCH,

                // Inspection conditions validations
                inspection_notes: ValidationType.INSPECTION_CONDITIONS,
                'inspection_and_condition_checks.condition_notes': ValidationType.INSPECTION_CONDITIONS,
                'inspection_and_condition_checks.package_condition': ValidationType.INSPECTION_CONDITIONS,
                'inspection_and_condition_checks.inspection_comments': ValidationType.INSPECTION_CONDITIONS,

                // Lot number validations
                lot_number: ValidationType.CROSS_DOCUMENT_LOT_NUMBER,
                'product_and_package_details.lot_number': ValidationType.CROSS_DOCUMENT_LOT_NUMBER,
                'product_and_package_details.batch_number': ValidationType.CROSS_DOCUMENT_LOT_NUMBER,
                'product_and_package_details.batch_lot_number': ValidationType.CROSS_DOCUMENT_LOT_NUMBER,

                // Product name validations (additional ML field)
                'product_and_package_details.item_description': ValidationType.SHIPMENT_PRODUCT_CONSISTENCY,
            };
        }

        // Certificate of Analysis validations
        if (documentType === 'CertificateOfAnalysis' || documentType === 'COA') {
            return {
                ...commonValidations,
                unique_identifier_description: ValidationType.UNIQUE_IDENTIFIER_DESCRIPTION_MATCH,
                'metadata.unique_identifier_description': ValidationType.UNIQUE_IDENTIFIER_DESCRIPTION_MATCH,
                // Product name validations
                'metadata.product_name': ValidationType.SHIPMENT_PRODUCT_CONSISTENCY,
                product_name: ValidationType.SHIPMENT_PRODUCT_CONSISTENCY,

                // Lot number validations
                'metadata.batch_lot_number': ValidationType.CROSS_DOCUMENT_LOT_NUMBER,
                lot_number: ValidationType.CROSS_DOCUMENT_LOT_NUMBER,
                batch_number: ValidationType.CROSS_DOCUMENT_LOT_NUMBER,
                'metadata.manufacturer_lot_number': ValidationType.CROSS_DOCUMENT_LOT_NUMBER,

                // DIN/NPN validations
                din: ValidationType.DIN_NPN_MATCH,
                npn: ValidationType.DIN_NPN_MATCH,
                'metadata.regulatory_product_number': ValidationType.DIN_NPN_MATCH,

                // Manufacturer/Fabricator validations
                'metadata.manufacturer_name': ValidationType.MANUFACTURER_SITE_MATCH,
                manufacturer_name: ValidationType.MANUFACTURER_SITE_MATCH,
                fabricator: ValidationType.FABRICATOR_MATCH,
                'metadata.fabricator_name': ValidationType.FABRICATOR_MATCH,

                'metadata.manufacturer_address': ValidationType.MANUFACTURER_ADDRESS_MATCH,
                manufacturer_address: ValidationType.MANUFACTURER_ADDRESS_MATCH,

                // Date validations
                manufacturing_date: ValidationType.MANUFACTURING_DATE_MATCH,
                'metadata.manufacturing_date': ValidationType.MANUFACTURING_DATE_MATCH,
                'metadata.manufacture_date': ValidationType.MANUFACTURING_DATE_MATCH,

                expiration_date: ValidationType.EXPIRY_DATE_CALCULATION,
                expiry_date: ValidationType.EXPIRY_DATE_CALCULATION,
                'metadata.expiration_date': ValidationType.EXPIRY_DATE_CALCULATION,
                'metadata.expiry_date': ValidationType.EXPIRY_DATE_CALCULATION,

                // Test Results validation (when implemented)
                test_results: ValidationType.TEST_RESULTS_SPECIFICATION_MATCH,
                'testing_information.test_results': ValidationType.TEST_RESULTS_SPECIFICATION_MATCH,

                testing_laboratory: ValidationType.TESTING_LABORATORY_MATCH,
                'metadata.testing_laboratory': ValidationType.TESTING_LABORATORY_MATCH,

                testing_laboratory_address: ValidationType.TESTING_LABORATORY_ADDRESS_MATCH,
                'metadata.testing_laboratory_address': ValidationType.TESTING_LABORATORY_ADDRESS_MATCH,

                // Specification document validations
                specification_number: ValidationType.FINISHED_PRODUCT_SPEC_MATCH,
                'metadata.specification_number': ValidationType.FINISHED_PRODUCT_SPEC_MATCH,
                specification_revision: ValidationType.FINISHED_PRODUCT_SPEC_MATCH,
                'metadata.specification_revision': ValidationType.FINISHED_PRODUCT_SPEC_MATCH,

            };
        }

        // Certificate of Conformance validations
        if (documentType === 'CertificateOfConformance' || documentType === 'COC') {
            return {
                ...commonValidations,
                unique_identifier_description: ValidationType.UNIQUE_IDENTIFIER_DESCRIPTION_MATCH,
                'metadata.unique_identifier_description': ValidationType.UNIQUE_IDENTIFIER_DESCRIPTION_MATCH,
                // Product description validations
                'metadata.product_description': ValidationType.COC_PRODUCT_DESCRIPTION,
                product_description: ValidationType.COC_PRODUCT_DESCRIPTION,

                // Manufacturer name validations
                'metadata.manufacturer_name': ValidationType.COC_MANUFACTURER_NAME,
                manufacturer_name: ValidationType.COC_MANUFACTURER_NAME,

                // Manufacturer address validations
                'metadata.manufacturer_address': ValidationType.COC_MANUFACTURER_ADDRESS,
                manufacturer_address: ValidationType.COC_MANUFACTURER_ADDRESS,

                // Certification standards validations (table name takes precedence)
                certification_standards: ValidationType.COC_CERTIFICATION_STANDARDS,
                'metadata.certification_standards': ValidationType.COC_CERTIFICATION_STANDARDS,

                // Regulatory numbers validations (table name takes precedence)
                regulatory_product_numbers: ValidationType.COC_REGULATORY_NUMBERS,
                'supplementary_fields.regulatory_product_numbers': ValidationType.COC_REGULATORY_NUMBERS,
                din: ValidationType.COC_REGULATORY_NUMBERS,
                npn: ValidationType.COC_REGULATORY_NUMBERS,

                // Lot number consistency validations
                'metadata.manufacturer_lot_number': ValidationType.COC_LOT_NUMBER_CONSISTENCY,
                lot_number: ValidationType.COC_LOT_NUMBER_CONSISTENCY,
                batch_number: ValidationType.COC_LOT_NUMBER_CONSISTENCY,

                // Date validations
                'critical_business_fields.manufacturing_date': ValidationType.MANUFACTURING_DATE_MATCH,
                'critical_business_fields.expiry_date': ValidationType.EXPIRY_DATE_CALCULATION,
            };
        }

        // Certificate of Manufacture validations
        if (documentType === 'CertificateOfManufacture' || documentType === 'COM') {
            return {
                ...commonValidations,
                unique_identifier_description: ValidationType.UNIQUE_IDENTIFIER_DESCRIPTION_MATCH,
                'product_identification.unique_identifier_description': ValidationType.UNIQUE_IDENTIFIER_DESCRIPTION_MATCH,
                // Product name validations
                'product_identification.product_name': ValidationType.COM_PRODUCT_NAME,
                product_name: ValidationType.COM_PRODUCT_NAME,

                // Strength/Potency validations
                'product_identification.strength_potency': ValidationType.COM_STRENGTH_POTENCY,
                strength: ValidationType.COM_STRENGTH_POTENCY,
                potency: ValidationType.COM_STRENGTH_POTENCY,
                strength_potency: ValidationType.COM_STRENGTH_POTENCY,

                // Package size/type validations
                'product_identification.package_size_type': ValidationType.COM_PACKAGE_SIZE_TYPE,
                package_size: ValidationType.COM_PACKAGE_SIZE_TYPE,
                package_type: ValidationType.COM_PACKAGE_SIZE_TYPE,
                packaging_type: ValidationType.COM_PACKAGE_SIZE_TYPE,

                // Marketing authorization number validations
                'regulatory_information.marketing_authorization_number': ValidationType.COM_MARKETING_AUTH_NUMBER,
                marketing_authorization_number: ValidationType.COM_MARKETING_AUTH_NUMBER,
                din: ValidationType.COM_MARKETING_AUTH_NUMBER,
                npn: ValidationType.COM_MARKETING_AUTH_NUMBER,

                // Manufacturing site name validations
                'manufacturing_site_information.site_name': ValidationType.COM_MANUFACTURING_SITE_NAME,
                manufacturing_site_name: ValidationType.COM_MANUFACTURING_SITE_NAME,
                manufacturer_name: ValidationType.COM_MANUFACTURING_SITE_NAME,

                // Manufacturing site address validations
                'manufacturing_site_information.site_address': ValidationType.COM_MANUFACTURING_SITE_ADDRESS,
                manufacturing_site_address: ValidationType.COM_MANUFACTURING_SITE_ADDRESS,
                manufacturer_address: ValidationType.COM_MANUFACTURING_SITE_ADDRESS,

                // Lot number consistency validations
                'product_identification.lot_batch_number': ValidationType.COM_LOT_NUMBER_CONSISTENCY,
                lot_number: ValidationType.COM_LOT_NUMBER_CONSISTENCY,
                batch_number: ValidationType.COM_LOT_NUMBER_CONSISTENCY,
                batch_lot_number: ValidationType.COM_LOT_NUMBER_CONSISTENCY,

                // Date validations
                'manufacturing_dates.date_of_manufacture': ValidationType.MANUFACTURING_DATE_MATCH,
                'manufacturing_dates.expiry_date': ValidationType.EXPIRY_DATE_CALCULATION,
            };
        }

        // Batch Certificate validations
        if (documentType === 'BatchCertificate') {
            return {
                ...commonValidations,
                unique_identifier_description: ValidationType.UNIQUE_IDENTIFIER_DESCRIPTION_MATCH,
                // Product name validations
                'product_information.product_name': ValidationType.SHIPMENT_PRODUCT_CONSISTENCY,
                'product_information.product_description': ValidationType.SHIPMENT_PRODUCT_CONSISTENCY,

                // Strength/Dosage validations
                'product_information.strength_potency_dosage': ValidationType.STRENGTH_DOSAGE_MATCH,
                strength: ValidationType.STRENGTH_DOSAGE_MATCH,
                potency: ValidationType.STRENGTH_DOSAGE_MATCH,
                dosage: ValidationType.STRENGTH_DOSAGE_MATCH,

                // Package size validations
                'product_information.package_size_quantity': ValidationType.PACKAGE_SIZE_MATCH,
                package_size: ValidationType.PACKAGE_SIZE_MATCH,

                // DIN/NPN validations
                'regulatory_and_customer_information.marketing_authorization_number': ValidationType.DIN_NPN_MATCH,
                din: ValidationType.DIN_NPN_MATCH,
                npn: ValidationType.DIN_NPN_MATCH,
                marketing_authorization_number: ValidationType.DIN_NPN_MATCH,

                // Manufacturer site validations
                'manufacturer_information.manufacturer_name': ValidationType.MANUFACTURER_SITE_MATCH,
                manufacturer_name: ValidationType.MANUFACTURER_SITE_MATCH,
                fabricator: ValidationType.MANUFACTURER_SITE_MATCH,

                // Manufacturer address validations
                'manufacturer_information.manufacturer_address': ValidationType.MANUFACTURER_ADDRESS_MATCH,
                manufacturer_address: ValidationType.MANUFACTURER_ADDRESS_MATCH,

                // Lot number validations
                'product_information.batch_lot_number': ValidationType.CROSS_DOCUMENT_LOT_NUMBER,
                lot_number: ValidationType.CROSS_DOCUMENT_LOT_NUMBER,
                batch_number: ValidationType.CROSS_DOCUMENT_LOT_NUMBER,
            };
        }

        // Physical Inspection Photo (Package Inspection) validations
        if (documentType === 'PhysicalInspectionPhoto') {
            return {
                ...commonValidations,
                // Simple OCR field validations
                din: ValidationType.PIP_DIN,
                npn: ValidationType.PIP_NPN,
                lot_number: ValidationType.PIP_LOT_NUMBER,
                expiry_date: ValidationType.PIP_EXPIRY_DATE,
                label_code: ValidationType.PIP_LABEL_CODE,
            };
        }

        // Physical Inspection Checklist validations
        if (documentType === 'PhysicalInspectionChecklist') {
            return {
                ...commonValidations,
            };
        }

        // Default: only common validations
        return commonValidations;
    }

    /**
     * Auto-link product from Receiving Report parsed fields
     * Searches MPD for product matching the extracted product name
     */
    async autoLinkProductFromReceivingReport(shipmentId: string, documentId: string): Promise<void> {
        this.logger.log(`=`.repeat(80));
        this.logger.log(`🔗 AUTO-LINKING PRODUCT FROM RECEIVING REPORT`);
        this.logger.log(`=`.repeat(80));

        try {
            // Get parsed fields from the document
            const fieldsRepo = this.shipmentDocumentsRepository.manager.getRepository(DocumentParsedFieldEntity);
            const fields = await fieldsRepo.find({ where: { documentId } as any });

            this.logger.log(`📋 Found ${fields.length} parsed fields`);

            // Look for product name in common field keys
            const productNameKeys = [
                'product_and_package_details.item_description',
                'product_and_package_details.product_name',
                'product_name',
                'metadata.product_name',
            ];

            let productName: string | null = null;
            let matchedKey: string | null = null;

            for (const key of productNameKeys) {
                const field = fields.find((f) => (f as any).fieldKey === key);
                if (field && (field as any).valueText) {
                    productName = (field as any).valueText;
                    matchedKey = key;
                    break;
                }
            }

            if (!productName) {
                this.logger.warn(
                    `⚠️  No product name found in parsed fields. Checked keys: ${productNameKeys.join(', ')}`,
                );
                this.logger.log(`=`.repeat(80));
                return;
            }

            this.logger.log(`✅ Found product name: "${productName}" from field "${matchedKey}"`);

            // Search MPD for matching product
            this.logger.log(`\n🔍 Searching MPD for product: "${productName}"`);
            const productsResult = await this.productsService.findAll({ page: 1, limit: 1000 });
            const products = productsResult.items;

            // Try exact match first (case-insensitive)
            let matchedProduct = products.find(
                (p) => p.productName && p.productName.toLowerCase() === productName.toLowerCase(),
            );

            if (!matchedProduct) {
                // Try fuzzy match
                this.logger.log(`   No exact match, trying fuzzy search...`);
                const productNames = products.map((p) => p.productName).filter(Boolean);
                const match = findBestMatch(productName, productNames);

                if (match && match.similarity > 0.8) {
                    matchedProduct = products.find((p) => p.productName === match.match);
                    this.logger.log(
                        `   ✅ Fuzzy match found: "${match.match}" (${(match.similarity * 100).toFixed(1)}% similar)`,
                    );
                } else {
                    this.logger.warn(
                        `   ❌ No good match found in MPD (best: ${match?.similarity ? (match.similarity * 100).toFixed(1) : 0}%)`,
                    );
                }
            } else {
                this.logger.log(`   ✅ Exact match found: "${matchedProduct.productName}"`);
            }

            if (!matchedProduct) {
                this.logger.warn(`⚠️  Could not auto-link product - no match in MPD`);
                this.logger.log(`=`.repeat(80));
                return;
            }

            // Link the product to the shipment
            this.logger.log(`\n💾 Linking product ${matchedProduct.id} to shipment ${shipmentId}`);
            await this.shipmentsRepository.update(
                { id: shipmentId } as any,
                { productId: matchedProduct.id, productNameAndSize: matchedProduct.productName } as any,
            );

            this.logger.log(`✅ Product successfully auto-linked!`);
            this.logger.log(`=`.repeat(80));
        } catch (error) {
            this.logger.error(`❌ Error auto-linking product: ${error.message}`, error.stack);
            this.logger.log(`=`.repeat(80));
            // Don't throw - auto-linking failures shouldn't block document processing
        }
    }

    /**
     * Automatically run validations after ML callback
     * This is called internally after document processing
     */
    async autoValidateAfterProcessing(documentId: string): Promise<void> {
        this.logger.log(`Auto-validating document ${documentId} after processing`);

        try {
            await this.validateDocument(documentId);
        } catch (error) {
            this.logger.error(`Auto-validation failed for document ${documentId}:`, error);
            // Don't throw - validation failures shouldn't block document processing
        }
    }

    // ==================== DOCUMENT PROVISION METHODS ====================

    /**
     * Get document provision data for a shipment (stored as JSONB in shipments table)
     */
    async getDocumentProvision(shipmentId: string, user?: any): Promise<any> {
        // Check user access
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        console.log('📖 Getting document provision for shipment:', shipmentId);

        const result = await this.shipmentsRepository.manager.query(
            `SELECT document_provisions FROM shipments WHERE id = $1 AND deleted_at IS NULL`,
            [shipmentId],
        );

        const data = result[0]?.document_provisions || null;
        console.log('📦 Retrieved document provision data:', JSON.stringify(data, null, 2));

        return { data: data };
    }

    /**
     * Update document provision data for a shipment (stored as JSONB in shipments table)
     */
    async updateDocumentProvision(shipmentId: string, data: any, user?: any): Promise<any> {
        // Check user access
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Update, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        console.log('💾 Updating document provision for shipment:', shipmentId);
        console.log('📝 Data to save:', JSON.stringify(data, null, 2));

        // Get current document provision to detect replaced documents
        const currentProvision = await this.getDocumentProvision(shipmentId, user);

        // Track documents that were replaced (old doc ID -> new doc ID)
        const replacedDocuments: Array<{ oldDocId: string; newDocId: string }> = [];

        if (currentProvision) {
            // Find all keys ending in _document_id (snake_case, single document fields)
            // The provision data uses snake_case keys like warehouse_receiving_report_document_id
            const documentIdKeys = Object.keys(data).filter((key) => key.endsWith('_document_id'));

            for (const key of documentIdKeys) {
                const oldDocId = currentProvision[key];
                const newDocId = data[key];

                // If the document ID changed (old existed and new is different), mark as replaced
                if (oldDocId && newDocId && oldDocId !== newDocId) {
                    replacedDocuments.push({ oldDocId, newDocId });
                    console.log(`📄 Document replaced: ${key} changed from ${oldDocId} to ${newDocId}`);
                }
            }

            // Handle array fields like packaging_inspection_document_ids
            // Note: For arrays, we track removals where a new document was uploaded in place
            // This is more complex - for now we handle simple single-doc replacements
        }

        // Mark replaced documents in the database
        for (const { oldDocId, newDocId } of replacedDocuments) {
            await this.shipmentDocumentsRepository.manager.query(
                `UPDATE shipment_documents
                 SET replaced_by_id = $1, updated_at = now()
                 WHERE id = $2 AND replaced_by_id IS NULL`,
                [newDocId, oldDocId],
            );
            console.log(`✅ Marked document ${oldDocId} as replaced by ${newDocId}`);
        }

        // Preserve ML-synced fields (number, isExtracted) on deviation/rework entries.
        // The frontend may have stale state if an ML callback synced a deviation number
        // between the last load and this save. We merge by documentId.
        const deviationArrayKeys = ['fabricator_deviations', 'fabricator_reworks', 'lab_deviations'];
        const existingProvisions = currentProvision?.data || {};
        for (const arrKey of deviationArrayKeys) {
            const incomingArr = data[arrKey];
            const existingArr = existingProvisions[arrKey];
            if (!Array.isArray(incomingArr) || !Array.isArray(existingArr)) continue;

            for (const entry of incomingArr) {
                if (!entry.documentId) continue;
                const existing = existingArr.find((e: any) => e.documentId === entry.documentId);
                if (existing?.number && !entry.number) {
                    entry.number = existing.number;
                    entry.isExtracted = existing.isExtracted ?? false;
                    this.logger.log(`[ProvisionSave] Preserved ML-synced number "${existing.number}" for ${arrKey} documentId=${entry.documentId}`);
                }
            }
        }

        // Update the JSONB column
        await this.shipmentsRepository.manager.query(
            `UPDATE shipments
             SET document_provisions = $1, updated_at = now()
             WHERE id = $2 AND deleted_at IS NULL`,
            [JSON.stringify(data), shipmentId],
        );

        console.log('✅ Document provision saved successfully');

        const result = await this.getDocumentProvision(shipmentId, user);
        console.log('📤 Returning saved data:', JSON.stringify(result, null, 2));

        return result;
    }

    // ==================== SAMPLE REQUEST FORM METHODS ====================

    private async buildSampleRequestPdfBufferFromEditedData(
        shipmentId: string,
        body: {
            lotNumber?: string;
            qcAddress?: string;
            rows: Array<{
                productId: string;
                sampleRequirementId: string;
                qtyForFullTesting?: string;
                qtyForIdTesting?: string;
                qtyForPackagingId?: string;
                qtyForLabTesting?: string;
                qtyForQc?: string;
                qtyForRetainsFull?: string;
                qtyForRetainsId?: string;
                qtyForRetainsLab?: string;
                qtyForOtherSamples?: string;
                noteForTesting?: string;
                noteForIdTesting?: string;
                noteForQc?: string;
                noteForRetains?: string;
                noteForOtherSamples?: string;
            }>;
        },
        signatureData: any | null,
        user?: any,
    ): Promise<{
        pdfBuffer: Buffer;
        lotNumber: string;
        qcAddress?: string;
        signatureRecordId?: string | null;
        signerName?: string | null;
        signerEmail?: string | null;
        signingTime?: Date | null;
    }> {
        if (!body || !Array.isArray(body.rows)) {
            throw new BadRequestException('rows is required and must be an array');
        }

        const formDataResponse = await this.getSampleRequestFormData(shipmentId, user);
        const { products, documentNumber, generatedDate, lotNumber: defaultLotNumber, clientName } = formDataResponse.data;

        const lotNumber = (body.lotNumber ?? defaultLotNumber) || 'N/A';

        const editsByRequirementId = new Map<string, any>();
        for (const row of body.rows) {
            if (!row?.sampleRequirementId) {
                continue;
            }
            editsByRequirementId.set(row.sampleRequirementId, {
                ...row,
                qtyForFullTesting: (row as any).qtyForFullTesting ?? (row as any).qtyForTesting,
                qtyForRetainsFull: (row as any).qtyForRetainsFull ?? (row as any).qtyForRetains,
            });
        }

        const editedProducts = (products || []).map((item: any) => {
            const editedRequirements = (item.sampleRequirements || []).map((req: any) => {
                const edit = editsByRequirementId.get(req.id);
                if (!edit) {
                    return req;
                }

                return {
                    ...req,
                    qtyForFullTesting:
                        edit.qtyForFullTesting !== undefined ? edit.qtyForFullTesting : req.qtyForFullTesting,
                    qtyForIdTesting: edit.qtyForIdTesting !== undefined ? edit.qtyForIdTesting : req.qtyForIdTesting,
                    qtyForPackagingId:
                        edit.qtyForPackagingId !== undefined ? edit.qtyForPackagingId : req.qtyForPackagingId,
                    qtyForLabTesting: edit.qtyForLabTesting !== undefined ? edit.qtyForLabTesting : req.qtyForLabTesting,
                    qtyForQc: edit.qtyForQc !== undefined ? edit.qtyForQc : req.qtyForQc,
                    qtyForRetainsFull:
                        edit.qtyForRetainsFull !== undefined ? edit.qtyForRetainsFull : req.qtyForRetainsFull,
                    qtyForRetainsId: edit.qtyForRetainsId !== undefined ? edit.qtyForRetainsId : req.qtyForRetainsId,
                    qtyForRetainsLab: edit.qtyForRetainsLab !== undefined ? edit.qtyForRetainsLab : req.qtyForRetainsLab,
                    qtyForOtherSamples:
                        edit.qtyForOtherSamples !== undefined ? edit.qtyForOtherSamples : req.qtyForOtherSamples,
                    noteForTesting: edit.noteForTesting !== undefined ? edit.noteForTesting : req.noteForTesting,
                    noteForIdTesting: edit.noteForIdTesting !== undefined ? edit.noteForIdTesting : req.noteForIdTesting,
                    noteForQc: edit.noteForQc !== undefined ? edit.noteForQc : req.noteForQc,
                    noteForRetains: edit.noteForRetains !== undefined ? edit.noteForRetains : req.noteForRetains,
                    noteForOtherSamples:
                        edit.noteForOtherSamples !== undefined ? edit.noteForOtherSamples : req.noteForOtherSamples,
                };
            });

            return {
                ...item,
                sampleRequirements: editedRequirements,
            };
        });

        // Handle manual entries: rows without a matching sampleRequirementId (user filled form manually)
        for (const row of body.rows) {
            if (row.sampleRequirementId) continue;
            const productEntry = editedProducts.find((p: any) => p.product?.id === row.productId);
            if (productEntry) {
                productEntry.sampleRequirements.push({
                    id: null,
                    qtyForFullTesting: ((row as any).qtyForFullTesting ?? (row as any).qtyForTesting) || '',
                    qtyForIdTesting: row.qtyForIdTesting || '',
                    qtyForPackagingId: row.qtyForPackagingId || '',
                    qtyForLabTesting: row.qtyForLabTesting || '',
                    qtyForQc: row.qtyForQc || '',
                    qtyForRetainsFull: ((row as any).qtyForRetainsFull ?? (row as any).qtyForRetains) || '',
                    qtyForRetainsId: row.qtyForRetainsId || '',
                    qtyForRetainsLab: row.qtyForRetainsLab || '',
                    qtyForOtherSamples: row.qtyForOtherSamples || '',
                    noteForTesting: row.noteForTesting || '',
                    noteForIdTesting: row.noteForIdTesting || '',
                    noteForQc: row.noteForQc || '',
                    noteForRetains: row.noteForRetains || '',
                    noteForOtherSamples: row.noteForOtherSamples || '',
                });
            }
        }

        const validData = editedProducts.filter((item: any) => item.sampleRequirements && item.sampleRequirements.length > 0);

        const html = this.pdfGeneratorService.generateSampleRequestHTML(
            validData,
            generatedDate,
            documentNumber,
            lotNumber,
            clientName,
            body.qcAddress,
            signatureData,
        );
        const pdfBuffer = await this.pdfGeneratorService.generatePdfFromHtml(html);

        return {
            pdfBuffer,
            lotNumber,
            qcAddress: body.qcAddress,
            signatureRecordId: signatureData?.signatureRecordId || null,
            signerName: signatureData?.signerName || null,
            signerEmail: signatureData?.signerEmail || null,
            signingTime: signatureData?.signingTime || null,
        };
    }


    /**
     * Get sample request form data for a shipment
     * Returns products linked to the shipment and document metadata
     */
    async getSampleRequestFormData(shipmentId: string, user?: any): Promise<any> {
        // Check user access
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        // Get shipment with documents
        const shipment = await this.shipmentsRepository.findOne({
            where: { id: shipmentId },
            relations: ['documents', 'documents.fields'],
        });

        if (!shipment) {
            throw new BadRequestException('Shipment not found');
        }

        let clientName: string | null = null;
        if ((shipment as any).customer) {
            const client = await this.shipmentsRepository.manager.query(
                `SELECT client_name FROM client_information_records WHERE id = $1 AND deleted_at IS NULL`,
                [(shipment as any).customer],
            );
            clientName = client?.[0]?.client_name || null;
        }

        // Check if ReceivingInspectionForm or CertificateOfAnalysis is uploaded and parsed

        const acceptedDocTypes = ['ReceivingInspectionForm', 'CertificateOfAnalysis'];
        const validStatuses = ['Parsed', 'Completed', 'Reviewed'];
        const hasRequiredDoc = (shipment.documents || []).some(
            (doc: any) => acceptedDocTypes.includes(doc.type) && doc.parseStatus && validStatuses.includes(doc.parseStatus),
        );
        if (!hasRequiredDoc) {
            throw new BadRequestException(
                'ReceivingInspectionForm or CertificateOfAnalysis must be uploaded and parsed before generating test request form',
            );
        }

        // Get document_number from ReceivingInspectionForm
        const receivingInspectionDoc = shipment.documents?.find((doc: any) => doc.type === 'ReceivingInspectionForm');
        const documentNumberField = receivingInspectionDoc?.fields?.find(
            (f: any) => f.fieldKey === 'report_metadata.document_number',
        );
        const documentNumber = documentNumberField?.acceptedValueText || documentNumberField?.valueText || 'N/A';

        // Get batch_lot_number from all shipment documents
        const allParsedFields = (shipment.documents || []).flatMap((d: any) => d.fields || []);
        const lotNumberFields = allParsedFields.filter(
            (f: any) =>
                (f.fieldKey === 'metadata.batch_lot_number' || f.fieldKey === 'product_and_package_details.batch_lot_number') &&
                (f.acceptedValueText || f.valueText),
        );
        const lotNumbers = [...new Set(lotNumberFields.map((f: any) => f.acceptedValueText || f.valueText))].filter(Boolean);
        const lotNumber = lotNumbers.length > 0 ? lotNumbers.join(', ') : 'N/A';

        // Get products linked to this shipment
        const productIds: string[] = [];
        if (shipment.productId) {
            productIds.push(shipment.productId);
        }

        if (productIds.length === 0) {
            throw new BadRequestException(
                'No products linked to this shipment. Please link products before generating sample request form.',
            );
        }

        // Fetch products and their sample requirements sequentially to avoid DB performance issues
        const productsWithRequirements: Array<{ product: any; sampleRequirements: any }> = [];
        for (const productId of productIds) {
            const product = await this.productsService.findOne(productId);
            const sampleRequirements = await this.productSampleRequirementsService.findByProductId(productId);
            productsWithRequirements.push({
                product,
                sampleRequirements,
            });
        }

        return {
            data: {
                clientRecordId: (shipment as any).customer || null,
                clientName,
                products: productsWithRequirements,
                documentNumber,
                lotNumber,
                generatedDate: new Date().toISOString(),
            },
        };
    }

    async getTestRequestFormData(shipmentId: string, user?: any): Promise<any> {
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const shipment = await this.shipmentsRepository.findOne({
            where: { id: shipmentId },
            relations: ['documents', 'documents.fields'],
        });

        if (!shipment) {
            throw new BadRequestException('Shipment not found');
        }

        let clientName: string | null = null;
        if ((shipment as any).customer) {
            const client = await this.shipmentsRepository.manager.query(
                `SELECT client_name FROM client_information_records WHERE id = $1 AND deleted_at IS NULL`,
                [(shipment as any).customer],
            );
            clientName = client?.[0]?.client_name || null;
        }

        const acceptedDocTypes = ['ReceivingInspectionForm', 'CertificateOfAnalysis'];
        const receivingDoc = shipment.documents?.find((d) => acceptedDocTypes.includes(d.type));
        const validStatuses = ['Parsed', 'Completed', 'Reviewed'];
        if (!receivingDoc || !receivingDoc.parseStatus || !validStatuses.includes(receivingDoc.parseStatus)) {
            throw new BadRequestException(
                'ReceivingInspectionForm or CertificateOfAnalysis must be uploaded and parsed before generating test request form',
            );
        }

        const productIds: string[] = [];
        if (shipment.productId) {
            productIds.push(shipment.productId);
        }

        if (productIds.length === 0) {
            throw new BadRequestException(
                'No products linked to this shipment. Please link products before generating test request form.',
            );
        }

        // Get lot numbers from lots table
        const shipmentLots = await this.lotsRepository.find({
            where: { shipmentId: shipment.id },
        });
        const shipmentLotNumbers = shipmentLots.map((lot) => lot.lotNumber).filter(Boolean);

        // Also check parsed fields from documents
        const allParsedFields = (shipment.documents || []).flatMap((d: any) => d.fields || []);
        const lotNumberFields = allParsedFields.filter(
            (f: any) =>
                (f.fieldKey === 'metadata.batch_lot_number' || f.fieldKey === 'product_and_package_details.batch_lot_number') &&
                (f.acceptedValueText || f.valueText),
        );
        const documentLotNumbers = [...new Set(lotNumberFields.map((f: any) => f.acceptedValueText || f.valueText))].filter(Boolean);

        // Combine lot numbers from both sources
        const allLotNumbers = [...new Set([...shipmentLotNumbers, ...documentLotNumbers])];
        const batchLotNumber = allLotNumbers.length > 0 ? allLotNumbers.join(', ') : 'N/A';

        const products = await Promise.all(
            productIds.map(async (productId) => {
                const product = await this.productsService.findOne(productId);
                return {
                    id: product.id,
                    productName: product.productName,
                    productCode: product.clientProductNumber,
                    batchLotNumber,
                };
            }),
        );

        return {
            data: {
                products,
                clientName,
            },
        };
    }

    async getPackagingInspectionFormData(shipmentId: string, productId: string, user?: any): Promise<any> {
        if (user?.id && user?.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const data = await this.packagingInspectionPdfService.getPackagingInspectionFormData(shipmentId, productId);
        return { data };
    }


    /**
     * Generate sample request form PDF for a shipment using edited form data supplied by client.
     */
    async generateSampleRequestPDFWithEditedData(
        shipmentId: string,
        body: {
            lotNumber?: string;
            qcAddress?: string;
            approvedByUserId?: string | null;
            rows: Array<{
                productId: string;
                sampleRequirementId: string;
                qtyForFullTesting?: string;
                qtyForTesting?: string;
                qtyForIdTesting?: string;
                qtyForPackagingId?: string;
                qtyForLabTesting?: string;
                qtyForQc?: string;
                qtyForRetainsFull?: string;
                qtyForRetains?: string;
                qtyForRetainsId?: string;
                qtyForRetainsLab?: string;
                qtyForOtherSamples?: string;
                noteForTesting?: string;
                noteForIdTesting?: string;
                noteForQc?: string;
                noteForRetains?: string;
                noteForOtherSamples?: string;
            }>;
        },
        res: any,
        user?: any,
    ): Promise<void> {
        // Check user access
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const { pdfBuffer } = await this.buildSampleRequestPdfBufferFromEditedData(
            shipmentId,
            { ...body, rows: body.rows },
            null,
            user,
        );

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename=sample-request-form-preview-${shipmentId}.pdf`);
        res.send(pdfBuffer);
    }

    async finalizeSampleRequestPDFWithEditedDataForDownload(
        shipmentId: string,
        body: {
            lotNumber?: string;
            qcAddress?: string;
            approvedByUserId?: string | null;
            rows: Array<{
                productId: string;
                sampleRequirementId: string;
                qtyForFullTesting?: string;
                qtyForTesting?: string;
                qtyForIdTesting?: string;
                qtyForPackagingId?: string;
                qtyForLabTesting?: string;
                qtyForQc?: string;
                qtyForRetainsFull?: string;
                qtyForRetains?: string;
                qtyForRetainsId?: string;
                qtyForRetainsLab?: string;
                qtyForOtherSamples?: string;
                noteForTesting?: string;
                noteForIdTesting?: string;
                noteForQc?: string;
                noteForRetains?: string;
                noteForOtherSamples?: string;
            }>;
        },
        res: any,
        user?: any,
    ): Promise<void> {
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const signerUserId = body?.approvedByUserId || user?.id || null;
        if (!signerUserId) {
            throw new BadRequestException('No signer available for finalizing PDF');
        }

        const signatureData = await this.userSignatureService.getSignatureDataForPdf(
            signerUserId,
            'I approve this sample request form',
        );

        if (!signatureData) {
            throw new BadRequestException('Selected signer does not have a signature configured');
        }

        const metadata = await this.buildSampleRequestPdfBufferFromEditedData(
            shipmentId,
            { ...body, rows: body.rows },
            signatureData,
            user,
        );

        try {
            await this.auditLogService.createAuditLog({
                actorUserId: user?.id || null,
                actorType: user?.id ? AuditActorType.USER : AuditActorType.SYSTEM,
                subjectType: 'shipment',
                subjectId: shipmentId,
                action: AuditAction.SYSTEM_CONFIG_CHANGED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: {
                    event: 'SAMPLE_REQUEST_PDF_FINALIZED_DOWNLOAD',
                    shipmentId,
                    lotNumber: metadata.lotNumber,
                    qcAddress: body?.qcAddress,
                    approvedByUserId: body?.approvedByUserId || null,
                    signed: true,
                    signatureRecordId: metadata.signatureRecordId || null,
                    signerName: metadata.signerName || null,
                    signerEmail: metadata.signerEmail || null,
                    signingTime: metadata.signingTime || null,
                },
            });
        } catch (e) {
            this.logger.error(`Failed to create audit log for Sample request pdf finalization: ${e?.message || e}`);
        }

        try {
            await this.createShipmentStepForGeneratedPdf({
                shipmentId,
                name: 'Sample request pdf',
                pdfBuffer: metadata.pdfBuffer,
                executedBy: user?.id || null,
            });
        } catch (e) {
            this.logger.error(`Failed to persist finalized Sample request pdf to S3/shipment_steps: ${e?.message || e}`);
        }

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
            'Content-Disposition',
            `attachment; filename=sample-request-form-${shipmentId}-${new Date().toISOString().split('T')[0]}.pdf`,
        );
        res.send(metadata.pdfBuffer);
    }

    async finalizeSampleRequestPDFWithEditedDataForEmail(
        shipmentId: string,
        body: {
            lotNumber?: string;
            qcAddress?: string;
            approvedByUserId?: string | null;
            rows: Array<{
                productId: string;
                sampleRequirementId: string;
                qtyForFullTesting?: string;
                qtyForTesting?: string;
                qtyForIdTesting?: string;
                qtyForPackagingId?: string;
                qtyForLabTesting?: string;
                qtyForQc?: string;
                qtyForRetainsFull?: string;
                qtyForRetains?: string;
                qtyForRetainsId?: string;
                qtyForRetainsLab?: string;
                qtyForOtherSamples?: string;
                noteForTesting?: string;
                noteForIdTesting?: string;
                noteForQc?: string;
                noteForRetains?: string;
                noteForOtherSamples?: string;
            }>;
            receiverEmail?: string;
            receiverEmails?: string[];
            subject?: string;
            messageBody?: string;
        },
        user?: any,
    ): Promise<{ data: { sent: boolean } }> {
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const receiverEmails = Array.isArray(body?.receiverEmails)
            ? (body.receiverEmails || []).filter((e) => typeof e === 'string' && e.trim().length > 0)
            : [];
        const legacyReceiver = body?.receiverEmail || null;

        const finalReceiverEmails = receiverEmails.length > 0 ? receiverEmails : legacyReceiver ? [legacyReceiver] : [];
        if (finalReceiverEmails.length === 0) {
            throw new BadRequestException('receiverEmails is required');
        }

        const signerUserId = body?.approvedByUserId || user?.id || null;
        if (!signerUserId) {
            throw new BadRequestException('No signer available for finalizing PDF');
        }

        const signatureData = await this.userSignatureService.getSignatureDataForPdf(
            signerUserId,
            'I approve this sample request form',
        );

        if (!signatureData) {
            throw new BadRequestException('Selected signer does not have a signature configured');
        }

        const metadata = await this.buildSampleRequestPdfBufferFromEditedData(
            shipmentId,
            { ...body, rows: body.rows },
            signatureData,
            user,
        );

        try {
            await this.auditLogService.createAuditLog({
                actorUserId: user?.id || null,
                actorType: user?.id ? AuditActorType.USER : AuditActorType.SYSTEM,
                subjectType: 'shipment',
                subjectId: shipmentId,
                action: AuditAction.SYSTEM_CONFIG_CHANGED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: {
                    event: 'SAMPLE_REQUEST_PDF_FINALIZED_EMAIL',
                    shipmentId,
                    receiverEmails: finalReceiverEmails,
                    lotNumber: metadata.lotNumber,
                    qcAddress: body?.qcAddress,
                    approvedByUserId: body?.approvedByUserId || null,
                    signed: true,
                    signatureRecordId: metadata.signatureRecordId || null,
                    signerName: metadata.signerName || null,
                    signerEmail: metadata.signerEmail || null,
                    signingTime: metadata.signingTime || null,
                },
            });
        } catch (e) {
            this.logger.error(`Failed to create audit log for Sample request pdf email finalization: ${e?.message || e}`);
        }

        try {
            await this.createShipmentStepForGeneratedPdf({
                shipmentId,
                name: 'Sample request pdf',
                pdfBuffer: metadata.pdfBuffer,
                executedBy: user?.id || null,
            });
        } catch (e) {
            this.logger.error(`Failed to persist finalized Sample request pdf to S3/shipment_steps: ${e?.message || e}`);
        }

        const filename = `sample-request-form-${shipmentId}-${new Date().toISOString().split('T')[0]}.pdf`;
        const sendResults = await Promise.all(
            finalReceiverEmails.map((receiverEmail) =>
                this.loopsService.sendTransactionalEmail(
                    (process.env.LOOPS_DISPOSITION_PDF_EMAIL_TEMPLATE_ID as string) || '',
                    receiverEmail,
                    {
                        receiver: receiverEmail,
                        subject: body?.subject || 'Sample Request Form PDF',
                        body: body?.messageBody || 'Hello, please find the sample request form attached.',
                    },
                    [
                        {
                            filename,
                            contentType: 'application/pdf',
                            data: metadata.pdfBuffer.toString('base64'),
                        },
                    ],
                ),
            ),
        );
        const sent = sendResults.every(Boolean);

        return {
            data: {
                sent,
            },
        };
    }

    /**
     * Get test request template configuration for shipment's customer
     */
    async getTestRequestTemplateConfig(shipmentId: string) {
        const shipment = await this.shipmentsRepository.findOne({
            where: { id: shipmentId },
        });

        if (!shipment) {
            throw new BadRequestException('Shipment not found');
        }

        if (!shipment.customer) {
            throw new BadRequestException('Shipment does not have a customer assigned');
        }

        // Get template for customer
        const template = await this.pdfTemplateService.getTemplateForCustomer(shipment.customer, 'TEST_REQUEST');

        // Load and return template config
        const config = await this.pdfTemplateService.loadTemplateConfig(template);

        return {
            data: {
                templateId: template.id,
                templateName: template.templateName,
                config,
            },
        };
    }

    /**
     * Generate test request PDF using customer-specific template (v2)
     */
    async generateTestRequestPdfV2(
        shipmentId: string,
        productId: string,
        formData: Record<string, any>,
        res: any,
        user?: any,
    ): Promise<void> {
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        // Validate shipment exists
        const shipment = await this.shipmentsRepository.findOne({
            where: { id: shipmentId },
        });

        if (!shipment) {
            throw new BadRequestException('Shipment not found');
        }

        if (!shipment.customer) {
            throw new BadRequestException('Shipment does not have a customer assigned');
        }

        this.logger.log(
            `Previewing test request PDF v2 for shipment ${shipmentId}, product ${productId}, customer ${shipment.customer}`,
        );

        // Preview endpoint should have NO signature + NO side effects
        const signatureData: any = null;

        const html = await this.dynamicTestRequestPdfService.generateTestRequestHTML(
            shipment.customer,
            productId,
            formData,
            signatureData,
        );

        const pdfBuffer = await this.dynamicTestRequestPdfService.generatePdfFromHtml(html);

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename=test-request-v2-preview-${productId}.pdf`);
        res.send(pdfBuffer);
    }

    async finalizeTestRequestPdfV2ForDownload(
        shipmentId: string,
        productId: string,
        formData: Record<string, any>,
        res: any,
        user?: any,
    ): Promise<void> {
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const shipment = await this.shipmentsRepository.findOne({
            where: { id: shipmentId },
        });

        if (!shipment) {
            throw new BadRequestException('Shipment not found');
        }

        if (!shipment.customer) {
            throw new BadRequestException('Shipment does not have a customer assigned');
        }

        const isUuid = (value: any): boolean => {
            if (typeof value !== 'string') return false;
            return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
        };

        const signatureUserIdFromField = isUuid((formData as any)?.signature) ? (formData as any)?.signature : null;
        const signatureUserId =
            (formData as any)?.signatureUserId ||
            (formData as any)?.signedByUserId ||
            signatureUserIdFromField ||
            null;

        const signerUserId = signatureUserId || user?.id || null;
        if (!signerUserId) {
            throw new BadRequestException('No signer available for finalizing PDF');
        }

        if (signatureUserId) {
            const allowedRows: Array<{ user_id: string }> = await this.shipmentsRepository.manager.query(
                `SELECT user_id
                 FROM user_client_access
                 WHERE client_information_record_id = $1
                   AND user_id = $2`,
                [shipment.customer, signerUserId],
            );
            if (!allowedRows || allowedRows.length === 0) {
                throw new BadRequestException('Selected signer does not have access to this client');
            }
        }

        const signatureData = await this.userSignatureService.getSignatureDataForPdf(
            signerUserId,
            'I approve this test request form',
        );

        if (!signatureData) {
            throw new BadRequestException('Selected signer does not have a signature configured');
        }

        const html = await this.dynamicTestRequestPdfService.generateTestRequestHTML(
            shipment.customer,
            productId,
            formData,
            signatureData,
        );

        const pdfBuffer = await this.dynamicTestRequestPdfService.generatePdfFromHtml(html);

        try {
            await this.auditLogService.createAuditLog({
                actorUserId: user?.id || null,
                actorType: user?.id ? AuditActorType.USER : AuditActorType.SYSTEM,
                subjectType: 'shipment',
                subjectId: shipmentId,
                action: AuditAction.SYSTEM_CONFIG_CHANGED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: {
                    event: 'TEST_REQUEST_PDF_V2_FINALIZED_DOWNLOAD',
                    shipmentId,
                    productId,
                    customerId: shipment.customer,
                    signerUserId,
                    signed: true,
                    signatureRecordId: signatureData?.signatureRecordId || null,
                    signerName: signatureData?.signerName || null,
                    signerEmail: signatureData?.signerEmail || null,
                    signingTime: signatureData?.signingTime || null,
                },
            });
        } catch (e) {
            this.logger.error(`Failed to create audit log for Test request pdf v2 finalization: ${e?.message || e}`);
        }

        try {
            await this.createShipmentStepForGeneratedPdf({
                shipmentId,
                name: 'Test request pdf',
                pdfBuffer,
                executedBy: user?.id || null,
                keySuffix: productId,
            });
        } catch (e) {
            this.logger.error(`Failed to persist finalized Test request pdf v2 to S3/shipment_steps: ${e?.message || e}`);
        }

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="test-request-${productId}.pdf"`);
        res.send(pdfBuffer);
    }

    async finalizeTestRequestPdfV2ForEmail(
        shipmentId: string,
        productId: string,
        body: Record<string, any> & { receiverEmail?: string; receiverEmails?: string[]; subject?: string; messageBody?: string },
        user?: any,
    ): Promise<{ data: { sent: boolean } }> {
        if (user && user.id && user.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const shipment = await this.shipmentsRepository.findOne({
            where: { id: shipmentId },
        });

        if (!shipment) {
            throw new BadRequestException('Shipment not found');
        }

        if (!shipment.customer) {
            throw new BadRequestException('Shipment does not have a customer assigned');
        }

        const receiverEmails: string[] = Array.isArray((body as any)?.receiverEmails)
            ? ((body as any).receiverEmails as string[]).filter((e) => !!e)
            : [];
        const fallbackReceiverEmail = (body as any)?.receiverEmail || null;
        const finalReceiverEmails = receiverEmails.length > 0 ? receiverEmails : fallbackReceiverEmail ? [fallbackReceiverEmail] : [];

        if (finalReceiverEmails.length === 0) {
            throw new BadRequestException('receiverEmails is required');
        }

        if (!user?.id) {
            throw new BadRequestException('No signer available for finalizing PDF');
        }

        const signatureData = await this.userSignatureService.getSignatureDataForPdf(
            user.id,
            'I approve this test request form',
        );

        if (!signatureData) {
            throw new BadRequestException('Selected signer does not have a signature configured');
        }

        const html = await this.dynamicTestRequestPdfService.generateTestRequestHTML(
            shipment.customer,
            productId,
            body,
            signatureData,
        );

        const pdfBuffer = await this.dynamicTestRequestPdfService.generatePdfFromHtml(html);

        try {
            await this.auditLogService.createAuditLog({
                actorUserId: user?.id || null,
                actorType: user?.id ? AuditActorType.USER : AuditActorType.SYSTEM,
                subjectType: 'shipment',
                subjectId: shipmentId,
                action: AuditAction.SYSTEM_CONFIG_CHANGED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: {
                    event: 'TEST_REQUEST_PDF_V2_FINALIZED_EMAIL',
                    shipmentId,
                    productId,
                    customerId: shipment.customer,
                    receiverEmails: finalReceiverEmails,
                    signerUserId: user?.id || null,
                    signed: true,
                    signatureRecordId: signatureData?.signatureRecordId || null,
                    signerName: signatureData?.signerName || null,
                    signerEmail: signatureData?.signerEmail || null,
                    signingTime: signatureData?.signingTime || null,
                },
            });
        } catch (e) {
            this.logger.error(`Failed to create audit log for Test request pdf v2 email finalization: ${e?.message || e}`);
        }

        try {
            await this.createShipmentStepForGeneratedPdf({
                shipmentId,
                name: 'Test request pdf',
                pdfBuffer,
                executedBy: user?.id || null,
                keySuffix: productId,
            });
        } catch (e) {
            this.logger.error(`Failed to persist finalized Test request pdf v2 to S3/shipment_steps: ${e?.message || e}`);
        }

        const filename = `test-request-${productId}-${new Date().toISOString().split('T')[0]}.pdf`;
        const templateId =
            (process.env.LOOPS_DISPOSITION_PDF_EMAIL_TEMPLATE_ID as string);

        const sendResults = await Promise.all(
            finalReceiverEmails.map((email) =>
                this.loopsService.sendTransactionalEmail(
                    templateId,
                    email,
                    {
                        receiver: email,
                        subject: (body as any)?.subject || 'Test Request form PDF',
                        body: (body as any)?.messageBody || 'Hello, please find the test request form attached.',
                    },
                    [
                        {
                            filename,
                            contentType: 'application/pdf',
                            data: pdfBuffer.toString('base64'),
                        },
                    ],
                ),
            ),
        );
        const sent = sendResults.length > 0 && sendResults.every(Boolean);

        return {
            data: {
                sent,
            },
        };
    }

    /**
     * Get client contacts for shipment customer
     */
    async getClientContacts(shipmentId: string): Promise<{ data: any[] }> {
        // Get shipment with customer
        const shipment = await this.shipmentsRepository.findOne({
            where: { id: shipmentId },
        });

        if (!shipment) {
            throw new NotFoundException('Shipment not found');
        }

        if (!shipment.customer) {
            throw new NotFoundException('Shipment does not have a customer assigned');
        }

        this.logger.log(`Fetching contacts for customer ${shipment.customer}`);

        // Get entity_contacts for this customer (CLIENT_RECORD type)
        const entityContacts = await this.entityContactRepository.find({
            where: {
                entityId: shipment.customer,
                entityType: EntityType.CLIENT_RECORD,
            },
        });

        if (!entityContacts || entityContacts.length === 0) {
            this.logger.log(`No contacts found for customer ${shipment.customer}`);
            return { data: [] };
        }

        // Get contact IDs
        const contactIds = entityContacts.map((ec) => ec.contactId);

        // Fetch actual contacts
        const contacts = await this.contactRepository.find({
            where: {
                id: In(contactIds),
            },
        });

        // Map contacts with additional info from entity_contacts
        const mappedContacts = contacts.map((contact) => {
            const entityContact = entityContacts.find((ec) => ec.contactId === contact.id);

            return {
                id: contact.id,
                fullName: contact.fullName,
                companyName: entityContact?.context || '', // Using context as company name
                email: contact.email,
                phone: contact.phone,
                phoneExt: '', // Not in contact entity
                address: '', // Not in contact entity
                city: '', // Not in contact entity
                provState: '', // Not in contact entity
                postalCode: '', // Not in contact entity
                country: '', // Not in contact entity
                positionTitle: contact.positionTitle,
                roleDescription: entityContact?.roleDescription || '',
            };
        });

        return { data: mappedContacts };
    }

    async getClientUsers(shipmentId: string, user?: any): Promise<{ data: any[] }> {
        if (user?.id && user?.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const shipment = await this.shipmentsRepository.findOne({
            where: { id: shipmentId },
        });

        if (!shipment) {
            throw new NotFoundException('Shipment not found');
        }

        if (!shipment.customer) {
            throw new NotFoundException('Shipment does not have a customer assigned');
        }

        // Get users with client access + shipment assignees, excluding blocked users
        const rows: Array<{ userId: string; userEmail: string; userRole: string }> = await this.shipmentsRepository.manager.query(
            `SELECT DISTINCT u.id as "userId",
                    u.email as "userEmail",
                    u.role as "userRole"
             FROM users u
             WHERE u.deleted_at IS NULL
               AND u.status = 'Active'
               AND (
                   u.id IN (
                       SELECT uca.user_id FROM user_client_access uca
                       WHERE uca.client_information_record_id = $1
                   )
                   OR u.id IN (
                       SELECT sa.user_id FROM shipment_assignees sa
                       WHERE sa.shipment_id = $2
                   )
               )
             ORDER BY u.email ASC`,
            [shipment.customer, shipmentId],
        );

        return { data: rows || [] };
    }
    async generateOverviewPDF(shipmentId: string, overviewData: any, res: any, user?: any): Promise<void> {
        if (user?.id && user?.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const pdfBuffer = await this.pdfGeneratorService.generateOverviewPDF(shipmentId, overviewData);

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
            'Content-Disposition',
            `attachment; filename=overview-summary-${shipmentId}-${new Date().toISOString().split('T')[0]}.pdf`,
        );
        res.send(pdfBuffer);
    }

    /**
     * Download all shipment documents as a ZIP archive
     */
    async downloadAllDocumentsAsZip(shipmentId: string, res: any, user?: any): Promise<void> {
        if (user?.id && user?.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        // Get all current (non-replaced) documents with a storage URI
        const documents = await this.shipmentDocumentsRepository.find({
            where: {
                shipmentId,
                replacedById: IsNull(),
            },
            order: { type: 'ASC', createdAt: 'ASC' },
        });

        const docsWithStorage = documents.filter((d: any) => d.storageUri);
        if (docsWithStorage.length === 0) {
            throw new BadRequestException('No documents available for download');
        }

        const archiver = await import('archiver');
        const archive = archiver.default('zip', { zlib: { level: 5 } });

        const dateSuffix = new Date().toISOString().split('T')[0];
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename=disposition-documents-${shipmentId}-${dateSuffix}.zip`);

        archive.pipe(res);

        // Track filenames to avoid collisions
        const usedNames = new Map<string, number>();

        for (const doc of docsWithStorage as any[]) {
            try {
                const buffer = await this.s3Service.downloadFileBuffer(doc.storageUri);

                // Build filename: Type/filename, deduplicating if needed
                const folder = doc.type || 'Other';
                let name = doc.filename || `document-${doc.id}`;
                const key = `${folder}/${name}`;
                const count = usedNames.get(key) || 0;
                if (count > 0) {
                    const ext = name.includes('.') ? '.' + name.split('.').pop() : '';
                    const base = ext ? name.slice(0, -ext.length) : name;
                    name = `${base} (${count})${ext}`;
                }
                usedNames.set(key, count + 1);

                archive.append(buffer, { name: `${folder}/${name}` });
            } catch (error) {
                this.logger.warn(`Failed to download document ${doc.id} from S3: ${error.message}`);
            }
        }

        await archive.finalize();
    }

    /**
     * Generate packaging inspection PDF
     */
    async generatePackagingInspectionPdf(
        shipmentId: string,
        productId: string,
        formData: Record<string, any>,
        res: any,
        user?: any,
    ): Promise<void> {
        if (user?.id && user?.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const shipment = await this.shipmentsRepository.findOne({
            where: { id: shipmentId },
        });

        if (!shipment) {
            throw new BadRequestException('Shipment not found');
        }

        this.logger.log(`Generating packaging inspection PDF for shipment ${shipmentId}, product ${productId}`);

        const clientName = (formData as any)?.clientName ?? null;
        if ((formData as any)?.clientName !== undefined) {
            delete (formData as any).clientName;
        }

        const html = await this.packagingInspectionPdfService.generatePackagingInspectionHTML(
            shipmentId,
            productId,
            formData as any,
            {
                inspectedBy: null,
                packagingInspectedBy: null,
                approvedBy: null,
            },
            clientName,
        );

        const pdfBuffer = await this.pdfGeneratorService.generatePdfFromHtml(html);

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="packaging-inspection-preview-${productId}.pdf"`);
        res.send(pdfBuffer);
    }

    async finalizePackagingInspectionPdfForSave(
        shipmentId: string,
        productId: string,
        formData: Record<string, any>,
        user?: any,
    ): Promise<{ data: { saved: boolean } }> {
        if (user?.id && user?.role) {
            const hasAccess = await this.canUserAccessShipment(CaslAction.Read, user, shipmentId);
            if (!hasAccess) {
                throw new ForbiddenException('You do not have access to this shipment');
            }
        }

        const shipment = await this.shipmentsRepository.findOne({
            where: { id: shipmentId },
        });

        if (!shipment) {
            throw new BadRequestException('Shipment not found');
        }

        this.logger.log(
            `Finalizing packaging inspection PDF for save for shipment ${shipmentId}, product ${productId}`,
        );

        const inspectedByUserId = (formData as any)?.inspectedByUserId || null;
        const packagingInspectedByUserId = (formData as any)?.packagingInspectedByUserId || null;
        const approvedByUserId = (formData as any)?.approvedByUserId || null;

        const clientName = (formData as any)?.clientName ?? null;
        if ((formData as any)?.clientName !== undefined) {
            delete (formData as any).clientName;
        }

        const requestedSignerUserIds = [inspectedByUserId, packagingInspectedByUserId, approvedByUserId].filter((id) =>
            Boolean(id),
        ) as string[];

        if (requestedSignerUserIds.length > 0) {
            if (!shipment.customer) {
                throw new BadRequestException('Shipment does not have a customer assigned');
            }

            const allowedRows: Array<{ user_id: string }> = await this.shipmentsRepository.manager.query(
                `SELECT user_id
                 FROM user_client_access
                 WHERE client_information_record_id = $1
                   AND user_id = ANY($2)`,
                [shipment.customer, requestedSignerUserIds],
            );

            const allowedSet = new Set((allowedRows || []).map((r) => r.user_id));
            const unauthorized = requestedSignerUserIds.filter((id) => !allowedSet.has(id));
            if (unauthorized.length > 0) {
                throw new BadRequestException('One or more selected users do not have access to this client');
            }
        }

        const [inspectedBySignature, packagingInspectedBySignature, approvedBySignature] = await Promise.all([
            inspectedByUserId
                ? this.userSignatureService.getSignatureDataForPdf(
                    inspectedByUserId,
                    'I inspected this packaging inspection form',
                )
                : Promise.resolve(null),
            packagingInspectedByUserId
                ? this.userSignatureService.getSignatureDataForPdf(
                    packagingInspectedByUserId,
                    'I inspected the packaging components for this form',
                )
                : Promise.resolve(null),
            approvedByUserId
                ? this.userSignatureService.getSignatureDataForPdf(
                    approvedByUserId,
                    (formData as any)?.signatureReason || 'I approve this packaging inspection form',
                )
                : Promise.resolve(null),
        ]);

        const html = await this.packagingInspectionPdfService.generatePackagingInspectionHTML(
            shipmentId,
            productId,
            formData as any,
            {
                inspectedBy: inspectedBySignature,
                packagingInspectedBy: packagingInspectedBySignature,
                approvedBy: approvedBySignature,
            },
            clientName,
        );

        const pdfBuffer = await this.pdfGeneratorService.generatePdfFromHtml(html);

        try {
            await this.auditLogService.createAuditLog({
                actorUserId: user?.id || null,
                actorType: user?.id ? AuditActorType.USER : AuditActorType.SYSTEM,
                subjectType: 'shipment',
                subjectId: shipmentId,
                action: AuditAction.SYSTEM_CONFIG_CHANGED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: {
                    event: 'PACKAGING_INSPECTION_PDF_SAVED',
                    shipmentId,
                    productId,
                    inspectedByUserId,
                    packagingInspectedByUserId,
                    approvedByUserId,
                    inspectedBySignatureRecordId: inspectedBySignature?.signatureRecordId || null,
                    packagingInspectedBySignatureRecordId: packagingInspectedBySignature?.signatureRecordId || null,
                    approvedBySignatureRecordId: approvedBySignature?.signatureRecordId || null,
                    signed: Boolean(inspectedBySignature || packagingInspectedBySignature || approvedBySignature),
                },
            });
        } catch (e) {
            this.logger.error(`Failed to create audit log for Packaging inspection pdf save: ${e?.message || e}`);
        }

        try {
            await this.createShipmentStepForGeneratedPdf({
                shipmentId,
                name: 'Packaging inspection pdf',
                pdfBuffer,
                executedBy: user?.id || null,
                keySuffix: productId,
            });
        } catch (e) {
            this.logger.error(
                `Failed to persist generated Package inspection pdf to S3/shipment_steps: ${e?.message || e}`,
            );
        }

        return { data: { saved: true } };
    }


    async checkAndProcessPackagingInspectionGroup(shipmentId: string): Promise<void> {
        this.logger.log(`Checking packaging inspection documents for shipment: ${shipmentId}`);

        const documentsInGroup = await this.shipmentDocumentsRepository.find({
            where: {
                shipmentId,
                type: 'PhysicalInspectionPhoto',
                deletedAt: null,
            } as any,
        });


        const individualDocs = documentsInGroup.filter((doc: any) => doc.mimeType !== 'image/group' && doc.deletedAt === null);

        this.logger.log(`Found ${individualDocs.length} individual PhysicalInspectionPhoto documents for shipment ${shipmentId}`);

        if (individualDocs.length === 0) {
            this.logger.log(`No individual PhysicalInspectionPhoto documents found for shipment ${shipmentId}`);
            return;
        }

        // Check if all are parsed
        const allParsed = individualDocs.every((doc: any) => doc.parseStatus === 'Parsed' && doc.deletedAt === null);

        if (!allParsed) {
            const parsedCount = individualDocs.filter((doc: any) => doc.parseStatus === 'Parsed').length;
            this.logger.log(`Shipment ${shipmentId}: ${parsedCount}/${individualDocs.length} PhysicalInspectionPhoto documents parsed. Waiting for remaining documents.`);
            return;
        }

        this.logger.log(`All PhysicalInspectionPhoto documents for shipment ${shipmentId} are parsed. Creating grouped document.`);

        // Check if grouped document already exists
        const existingGroupedDoc = documentsInGroup.find((doc: any) => doc.mimeType === 'image/group');

        // Aggregate data from all individual documents (only din, npn, expiry_date, label_code)
        const aggregatedFields = await this.aggregatePackagingInspectionFields(individualDocs.map((d: any) => d.id));


        const fieldsRepo = this.shipmentDocumentsRepository.manager.getRepository(DocumentParsedFieldEntity);

        let groupedDocId: string;
        if (existingGroupedDoc) {
            groupedDocId = (existingGroupedDoc as any).id;
            this.logger.log(`Grouped document already exists for shipment ${shipmentId}: ${groupedDocId}. Updating it.`);

            await this.shipmentDocumentsRepository.update(
                { id: groupedDocId } as any,
                {
                    filename: `Package Inspection (${individualDocs.length} images)`,
                    parseStatus: 'Parsed',
                    uploadedAt: new Date(),
                } as any,
            );

            await fieldsRepo.delete({ documentId: groupedDocId } as any);
            this.logger.log(`Cleared existing parsed fields for grouped document ${groupedDocId}`);
        } else {
            // Create grouped document in shipment_documents table
            const groupedDocument = this.shipmentDocumentsRepository.create({
                shipmentId,
                type: 'PhysicalInspectionPhoto',
                filename: `Package Inspection (${individualDocs.length} images)`,
                mimeType: 'image/group',
                storageUri: null,
                parseStatus: 'Parsed',
                uploadedAt: new Date(),
            } as any);

            const savedGroupedDoc = await this.shipmentDocumentsRepository.save(groupedDocument);
            groupedDocId = (savedGroupedDoc as any).id;
            this.logger.log(`Created grouped document: ${groupedDocId}`);
        }

        // Insert aggregated fields into document_parsed_fields

        for (const field of aggregatedFields) {
            const parsedField = fieldsRepo.create({
                documentId: groupedDocId,
                fieldKey: field.fieldKey,
                valueText: field.value,
                confidence: field.confidence,
                isAccepted: false,
            } as any);

            await fieldsRepo.save(parsedField);
            this.logger.log(`Inserted field ${field.fieldKey}: ${field.value} for grouped document`);
        }

        // Run validations on the grouped document
        await this.autoValidateAfterProcessing(groupedDocId);

        this.logger.log(`Completed grouped document creation and validation for shipment ${shipmentId}`);
    }

    /**
     * Aggregate fields from multiple packaging inspection images
     * Only aggregates: din, npn, lot_number, expiry_date, label_code
     * Returns array of fields with comma-separated values if multiple unique values exist
     * Fields with no values will have null value
     */
    async aggregatePackagingInspectionFields(documentIds: string[]): Promise<Array<{ fieldKey: string; value: string | null; confidence: number; hasMultipleValues: boolean }>> {
        const fieldsRepo = this.shipmentDocumentsRepository.manager.getRepository(DocumentParsedFieldEntity);

        const aggregated = {
            din: { values: new Set<string>(), confidences: [] as number[] },
            npn: { values: new Set<string>(), confidences: [] as number[] },
            lot_number: { values: new Set<string>(), confidences: [] as number[] },
            expiry_date: { values: new Set<string>(), confidences: [] as number[] },
            label_code: { values: new Set<string>(), confidences: [] as number[] },
        };

        // Collect all unique values from all documents
        for (const documentId of documentIds) {
            const fields = await fieldsRepo.find({
                where: { documentId } as any,
            });

            for (const field of fields) {
                const fieldKey = (field as any).fieldKey;
                const value = (field as any).valueText || (field as any).valueDate;
                const confidence = (field as any).confidence;

                if (!value) continue;

                // Only process the 4 required fields
                if (fieldKey in aggregated) {
                    aggregated[fieldKey].values.add(String(value));
                    if (confidence !== null && confidence !== undefined) {
                        aggregated[fieldKey].confidences.push(Number(confidence));
                    }
                }
            }
            this.logger.log("found fields in document", documentId, aggregated)
        }


        const result: Array<{ fieldKey: string; value: string | null; confidence: number; hasMultipleValues: boolean }> = [];

        for (const [fieldKey, data] of Object.entries(aggregated)) {
            if (data.values.size > 0) {
                const valuesArray = Array.from(data.values);
                const avgConfidence = data.confidences.length > 0
                    ? data.confidences.reduce((sum, c) => sum + c, 0) / data.confidences.length
                    : 0.5;

                result.push({
                    fieldKey,
                    value: valuesArray.join(', '),
                    confidence: avgConfidence,
                    hasMultipleValues: valuesArray.length > 1,
                });
            } else {
                result.push({
                    fieldKey,
                    value: null,
                    confidence: 0,
                    hasMultipleValues: false,
                });
            }
        }

        return result;
    }

    /**
     * Delete a document from a shipment
     * Soft deletes the document and all associated data (parsed fields, validations, etc.)
     */
    async deleteDocument(shipmentId: string, documentId: string, user?: any): Promise<{ message: string }> {
        this.logger.log(`Deleting document ${documentId} from shipment ${shipmentId}`);

        await this.purgeAndSoftDeleteDocument(shipmentId, documentId);

        this.logger.log(`Document ${documentId} deleted successfully`);

        return { message: 'Document deleted successfully' };
    }

    /**
     * Get documents from shipment that are available for comparison
     */
    async getDocumentsForComparison(shipmentId: string, user?: any) {
        // Verify shipment access
        const shipment = await this.getShipment(shipmentId, user);
        if (!shipment) {
            throw new NotFoundException(`Shipment ${shipmentId} not found`);
        }

        // Get all parsed documents (including those without extracted fields)
        // Exclude replaced documents - they are kept for audit trail but not shown in comparison
        const allDocuments = await this.shipmentDocumentsRepository.find({
            where: {
                shipmentId,
                parseStatus: 'Parsed',
                replacedById: IsNull(),
            },
            relations: ['fields'],
            order: { createdAt: 'DESC' },
        });

        // Filter out individual PhysicalInspectionPhoto images (keep only the grouped document)
        // Individual photos have type='PhysicalInspectionPhoto' and mimeType='image/jpeg' or similar
        // Grouped document has type='PhysicalInspectionPhoto' and mimeType='image/group'
        const documents = allDocuments.filter((doc: any) => {
            // If it's a PhysicalInspectionPhoto, only include if it's the grouped document
            if (doc.type === 'PhysicalInspectionPhoto') {
                return doc.mimeType === 'image/group';
            }
            // Include all other document types
            return true;
        });

        this.logger.log(`Found ${documents.length} parsed documents for shipment ${shipmentId} for comparison (filtered from ${allDocuments.length} total)`);
        documents.forEach(doc => {
            this.logger.log(`  - Document: ${doc.filename} (${doc.type}) - parseStatus: ${doc.parseStatus}, fields: ${doc.fields?.length || 0}`);
        });

        return {
            data: documents.map((doc) => ({
                id: doc.id,
                type: doc.type,
                filename: doc.filename,
                confidence: doc.confidence,
                parsedAt: doc.parsedAt,
                fieldCount: doc.fields?.length || 0,
                storageUri: doc.storageUri,
            })),
        };
    }

    /**
     * Compare two disposition documents from a shipment
     */
    async compareDocuments(shipmentId: string, documentIds: string[], user?: any) {
        // Verify shipment access
        const shipment = await this.getShipment(shipmentId, user);
        if (!shipment) {
            throw new NotFoundException(`Shipment ${shipmentId} not found`);
        }

        // Delegate to comparison service
        const result = await this.documentComparisonService.compareDocuments(shipmentId, documentIds);

        return { data: result };
    }

    // ==================== DEVIATION DETECTION ====================

    /**
     * Get deviation detection results for a shipment
     */
    async getDeviationDetection(shipmentId: string, analysisType?: 'mentions' | 'cross_document', user?: any) {
        // Verify shipment access
        const shipment = await this.getShipment(shipmentId, user);
        if (!shipment) {
            throw new NotFoundException(`Shipment ${shipmentId} not found`);
        }

        const result = await this.deviationDetectionService.getDetectionResults(shipmentId, analysisType);

        return { data: result };
    }

    /**
     * Force re-analyze deviation detection for a shipment
     */
    async forceAnalyzeDeviations(
        shipmentId: string,
        analysisType: 'mentions' | 'cross_document' = 'cross_document',
        user?: any,
    ) {
        // Verify shipment access
        const shipment = await this.getShipment(shipmentId, user);
        if (!shipment) {
            throw new NotFoundException(`Shipment ${shipmentId} not found`);
        }

        const result = await this.deviationDetectionService.forceAnalyzeShipment(shipmentId, analysisType);

        return { data: result };
    }

    private async createDeviationFromParsedDocument(
        shipmentId: string,
        documentId: string,
        documentType: string,
    ): Promise<void> {
        const fields = await this.shipmentsRepository.manager.find(DocumentParsedFieldEntity, {
            where: { documentId },
        });
        const fm = Object.fromEntries(fields.map((f) => [f.fieldKey, f.valueText]));

        const shipment = await this.shipmentsRepository.findOne({ where: { id: shipmentId } as any });
        if (!shipment?.productId) {
            this.logger.warn(`Shipment ${shipmentId} has no product linked — skipping deviation auto-create`);
            return;
        }

        let deviationNumber: string | undefined;
        let isExtracted = false;
        // For FabricatorDeviation, the document could be in fabricator_deviations OR fabricator_reworks
        let arrayKeys: string[] = [];

        if (documentType === 'FabricatorDeviation') {
            const rawNumber = fm['reportIdentification.deviationNumber'];
            deviationNumber = rawNumber || `FD-${shipmentId.slice(0, 8)}`;
            isExtracted = !!rawNumber;
            arrayKeys = ['fabricator_deviations', 'fabricator_reworks'];

            await this.deviationsService.upsertFromDocument({
                deviationNumber,
                productId: shipment.productId,
                shipmentId,
                source: 'Fabricator',
                sourceDocumentId: documentId,
                description: fm['deviationSummary.eventDescription'] || undefined,
                impact: fm['deviationSummary.impactAssessment'] || undefined,
                correctiveAction: fm['actionsTaken.correctiveActionSummary'] || undefined,
                preventiveAction: fm['actionsTaken.preventiveActionSummary'] || undefined,
                lotNumber: fm['productDetails.customerLotNumber'] || undefined,
                dateOpened: fm['reportIdentification.dateInitiated']
                    ? new Date(fm['reportIdentification.dateInitiated'])
                    : new Date(),
            });
            this.logger.log(`Auto-created Fabricator deviation from document ${documentId}`);
        } else if (documentType === 'LabDeviation') {
            const rawNumber = fm['reportIdentification.investigationNumber'];
            deviationNumber = rawNumber || `LD-${shipmentId.slice(0, 8)}`;
            isExtracted = !!rawNumber;
            arrayKeys = ['lab_deviations'];

            const testName = fm['oosDetails.testName'] || '';
            const result = fm['oosDetails.result'] || '';
            const spec = fm['oosDetails.specification'] || '';
            const description = `OOS: ${testName} — Result: ${result} (Spec: ${spec})`.trim();

            await this.deviationsService.upsertFromDocument({
                deviationNumber,
                productId: shipment.productId,
                shipmentId,
                source: 'TestLab',
                sourceDocumentId: documentId,
                description: description !== 'OOS:  — Result:  (Spec: )' ? description : undefined,
                impact: fm['investigationConclusion.conclusionSummary'] || undefined,
                lotNumber: fm['productDetails.lotNumbers'] || undefined,
                dateOpened: fm['reportIdentification.reportDate']
                    ? new Date(fm['reportIdentification.reportDate'])
                    : new Date(),
            });
            this.logger.log(`Auto-created Lab deviation from document ${documentId}`);
        }

        // Sync deviation number back to document_provisions JSONB
        // Uses atomic jsonb_set to avoid race conditions when multiple ML callbacks
        // or frontend saves run concurrently (read-modify-write on the full object would
        // cause one write to overwrite the other's changes).
        if (arrayKeys.length > 0 && deviationNumber) {
            try {
                const provisionResult = await this.shipmentsRepository.manager.query(
                    `SELECT document_provisions FROM shipments WHERE id = $1 AND deleted_at IS NULL`,
                    [shipmentId],
                );
                const provisions = provisionResult[0]?.document_provisions;
                this.logger.log(`[DeviationSync] provisions exists: ${!!provisions}, arrayKeys: ${arrayKeys.join(',')}, documentId: ${documentId}, deviationNumber: ${deviationNumber}`);

                if (!provisions) {
                    this.logger.warn(`[DeviationSync] No document_provisions found for shipment ${shipmentId}`);
                    return;
                }

                // Search across all candidate arrays for the matching documentId
                let matched = false;
                for (const key of arrayKeys) {
                    const arr = provisions[key];
                    if (!Array.isArray(arr)) continue;

                    this.logger.log(`[DeviationSync] Checking ${key}: ${arr.length} entries`);
                    arr.forEach((e: any, i: number) => {
                        this.logger.log(`[DeviationSync]   ${key}[${i}]: documentId=${e.documentId}, number=${e.number}`);
                    });

                    const idx = arr.findIndex((e: any) => e.documentId === documentId);
                    if (idx >= 0) {
                        // Atomic update: only touch the specific array entry's fields
                        await this.shipmentsRepository.manager.query(
                            `UPDATE shipments
                             SET document_provisions = jsonb_set(
                                   jsonb_set(
                                     document_provisions,
                                     $1::text[],
                                     $2::jsonb
                                   ),
                                   $3::text[],
                                   $4::jsonb
                                 ),
                                 updated_at = now()
                             WHERE id = $5`,
                            [
                                `{${key},${idx},number}`,
                                JSON.stringify(deviationNumber),
                                `{${key},${idx},isExtracted}`,
                                JSON.stringify(isExtracted),
                                shipmentId,
                            ],
                        );
                        this.logger.log(`[DeviationSync] SUCCESS — atomically synced "${deviationNumber}" to ${key}[${idx}] for document ${documentId}`);
                        matched = true;
                        break;
                    }
                }

                if (!matched) {
                    this.logger.warn(`[DeviationSync] No entry matches documentId=${documentId} in any array. Trying fallback...`);

                    // Fallback: find entry with null/missing documentId in any candidate array
                    for (const key of arrayKeys) {
                        const arr = provisions[key];
                        if (!Array.isArray(arr)) continue;

                        const idx = arr.findIndex((e: any) => e.documentId === null || !e.documentId);
                        if (idx >= 0) {
                            // Atomic update: set number, isExtracted, and documentId on the matched entry
                            await this.shipmentsRepository.manager.query(
                                `UPDATE shipments
                                 SET document_provisions = jsonb_set(
                                       jsonb_set(
                                         jsonb_set(
                                           document_provisions,
                                           $1::text[],
                                           $2::jsonb
                                         ),
                                         $3::text[],
                                         $4::jsonb
                                       ),
                                       $5::text[],
                                       $6::jsonb
                                     ),
                                     updated_at = now()
                                 WHERE id = $7`,
                                [
                                    `{${key},${idx},number}`,
                                    JSON.stringify(deviationNumber),
                                    `{${key},${idx},isExtracted}`,
                                    JSON.stringify(isExtracted),
                                    `{${key},${idx},documentId}`,
                                    JSON.stringify(documentId),
                                    shipmentId,
                                ],
                            );
                            this.logger.log(`[DeviationSync] FALLBACK — atomically matched null-documentId entry in ${key}[${idx}], synced "${deviationNumber}"`);
                            matched = true;
                            break;
                        }
                    }

                    if (!matched) {
                        this.logger.warn(`[DeviationSync] No fallback entry found. All entries already have documentIds.`);
                    }
                }
            } catch (err) {
                this.logger.warn(`[DeviationSync] Failed: ${err.message}`);
            }
        }
    }

}

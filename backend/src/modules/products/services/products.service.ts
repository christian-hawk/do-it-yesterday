import { Injectable, NotFoundException, ConflictException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
    CreateApprovedCarrierRequestDto,
    PaginationQueryDto,
    UpdateApprovedCarrierRequestDto,
} from '@qc/shared/dto/backend';
import {
    ProductRepository,
    MpdDocumentsRepository,
    FinishedProductSpecificationDocumentsRepository,
} from '../repositories';
import { ProductEntity, ProductOrganizationRoleEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { OrganizationService } from '@qc/modules/organizations';
import { S3Service } from '@qc/modules/common/services';
import { MLPipelineService } from '@qc/modules/shipments/services/ml-pipeline.service';
import { ApprovedCarrierDocumentsRepository } from '@qc/modules/client-information-records/repositories';
import { OrganizationType, SizeUnit } from '@qc/shared/enums';
import { ConfigService } from '@nestjs/config';
import { SFNClient, StopExecutionCommand } from '@aws-sdk/client-sfn';
import { calculateSimilarity, normalizeString } from '@qc/modules/shipments/utils/fuzzy-matching.util';
import { NotificationService } from '@qc/modules/notifications/services';
import { NotificationCategory, NotificationPriority, NotificationType } from '@qc/modules/notifications/enums';

@Injectable()
export class ProductService {
    private readonly logger = new Logger(ProductService.name);
    private static readonly PRODUCT_NAME_SIMILARITY_THRESHOLD = 0.75;

    private static readonly ORG_FIELD_MAPPINGS: Array<{
        field: string;
        type: OrganizationType;
        isPrimaryDefault?: boolean;
    }> = [
            { field: 'api_sites', type: OrganizationType.API_SITE },
            { field: 'fabricators', type: OrganizationType.FABRICATOR },
            { field: 'primary_packagers', type: OrganizationType.PRIMARY_PACKAGER, isPrimaryDefault: true },
            { field: 'secondary_packagers', type: OrganizationType.SECONDARY_PACKAGER },
            { field: 'labellers', type: OrganizationType.LABELLER },
            { field: 'finished_product_testers', type: OrganizationType.TESTER, isPrimaryDefault: true },
            { field: 'identity_testers', type: OrganizationType.TESTER },
            { field: 'microbial_testers', type: OrganizationType.TESTER },
            { field: 'canadian_labs', type: OrganizationType.TESTER },
            { field: 'confirmatory_testers', type: OrganizationType.TESTER },
            { field: 'stability_testers', type: OrganizationType.TESTER },
        ];

    constructor(
        private readonly productRepository: ProductRepository,
        private readonly organizationService: OrganizationService,
        private readonly mpdDocumentsRepository: MpdDocumentsRepository,
        private readonly finishedProductSpecificationDocumentsRepository: FinishedProductSpecificationDocumentsRepository,
        private readonly approvedCarrierDocumentsRepository: ApprovedCarrierDocumentsRepository,
        private readonly s3Service: S3Service,
        private readonly mlPipelineService: MLPipelineService,
        private readonly configService: ConfigService,
        private readonly notificationService: NotificationService,
        @InjectRepository(ProductOrganizationRoleEntity)
        private readonly productOrganizationRoleRepository: Repository<ProductOrganizationRoleEntity>,
    ) { }

    /**
     * Creates a new product record.
     *
     * @param data - Partial product entity data to create the product
     * @returns Promise containing the newly created product entity
     * @throws {ConflictException} When product name already exists
     */
    async create(data: Partial<ProductEntity>): Promise<ProductEntity> {
        try {
            const { clientInformationRecordId, ...productData } = data as any;

            const product = this.productRepository.create(productData as any) as unknown as ProductEntity;
            const saved = (await this.productRepository.save(product as any)) as unknown as ProductEntity;

            await this.setClientInformationRecordLink(saved.id, clientInformationRecordId);
            return await this.findOne(saved.id);
        } catch (error) {
            // Handle unique constraint violation for product name
            if (error.code === '23505' && error.detail?.includes('product_name')) {
                throw new ConflictException(`Product with name "${data.productName}" already exists`);
            }
            throw error;
        }
    }

    private async setClientInformationRecordLink(productId: string, clientInformationRecordId?: string): Promise<void> {
        if (!clientInformationRecordId) {
            return;
        }

        const clientRows = await this.productRepository.manager.query(
            `SELECT id
             FROM client_information_records
             WHERE id = $1
               AND deleted_at IS NULL
             LIMIT 1`,
            [clientInformationRecordId],
        );
        if (!clientRows?.[0]?.id) {
            throw new BadRequestException('Client record not found');
        }

        const existingRows = await this.productRepository.manager.query(
            `SELECT client_information_record_id AS "clientInformationRecordId"
             FROM client_information_record_products
             WHERE product_id = $1
             LIMIT 1`,
            [productId],
        );

        if (existingRows?.length > 0) {
            await this.productRepository.manager.query(
                `UPDATE client_information_record_products
                 SET client_information_record_id = $1
                 WHERE product_id = $2`,
                [clientInformationRecordId, productId],
            );
            return;
        }

        await this.productRepository.manager.query(
            `INSERT INTO client_information_record_products (client_information_record_id, product_id)
             VALUES ($1, $2)`,
            [clientInformationRecordId, productId],
        );
    }

    private async attachClientInformationRecord(product: ProductEntity): Promise<ProductEntity> {
        if (!product?.id) {
            return product;
        }

        const rows = await this.productRepository.manager.query(
            `SELECT
                cir.id AS "clientInformationRecordId",
                cir.client_name AS "clientName"
             FROM client_information_record_products cirp
             INNER JOIN client_information_records cir
                ON cir.id = cirp.client_information_record_id
                AND cir.deleted_at IS NULL
             WHERE cirp.product_id = $1
             LIMIT 1`,
            [product.id],
        );

        const clientInformationRecordId = rows?.[0]?.clientInformationRecordId;
        const clientName = rows?.[0]?.clientName;
        return {
            ...(product as any),
            clientInformationRecordId: clientInformationRecordId || undefined,
            clientName: clientName || undefined,
        } as any;
    }

    private async processProcessValidations(validations: any[], productId: string, manager: any): Promise<void> {
        const seen = new Set<string>();

        for (const validation of validations) {
            if (!validation) continue;

            const protocolRaw = validation.protocol_number ?? validation.protocolNumber;
            const reportRaw = validation.report_number ?? validation.reportNumber;

            const protocolNumber = protocolRaw ? String(protocolRaw).trim() : null;
            const reportNumber = reportRaw ? String(reportRaw).trim() : null;

            if (!protocolNumber && !reportNumber) continue;

            const key = `${(protocolNumber ?? '').toLowerCase()}::${(reportNumber ?? '').toLowerCase()}`;
            if (seen.has(key)) continue;
            seen.add(key);

            const existing = await manager.query(
                `SELECT id FROM product_process_validations
                 WHERE product_id = $1
                 AND (
                    (protocol_number IS NULL AND $2::text IS NULL)
                    OR (protocol_number IS NOT NULL AND $2::text IS NOT NULL AND protocol_number ILIKE $2::text)
                 )
                 AND (
                    (report_number IS NULL AND $3::text IS NULL)
                    OR (report_number IS NOT NULL AND $3::text IS NOT NULL AND report_number ILIKE $3::text)
                 )
                 LIMIT 1`,
                [productId, protocolNumber, reportNumber],
            );

            if (existing && existing.length > 0) {
                await manager.query(
                    `UPDATE product_process_validations
                     SET deleted_at = NULL,
                         updated_at = NOW()
                     WHERE id = $1`,
                    [existing[0].id],
                );
            } else {
                await manager.query(
                    `INSERT INTO product_process_validations (
                        product_id, protocol_number, report_number
                    ) VALUES ($1, $2, $3)`,
                    [productId, protocolNumber, reportNumber],
                );
            }
        }
    }

    /**
     * Retrieves a paginated list of all products.
     *
     * @param query - Pagination query parameters including page and limit
     * @returns Promise containing paginated product results with metadata
     */
    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ProductEntity>> {
        const { page = 1, limit = 10, search, sortBy, sortOrder = 'ASC' } = query;
        const offset = (page - 1) * limit;

        const queryBuilder = this.productRepository.createQueryBuilder('product');

        // Left join with organizations table to enable search by organization name
        queryBuilder.leftJoinAndSelect('product.mahOrganization', 'mahOrganization');

        if (search && search.trim()) {
            const searchTerm = search.trim();
            // Escape SQL wildcards to prevent wildcard injection
            const escapedTerm = searchTerm.replace(/[%_]/g, '\\$&');
            queryBuilder.where(
                '(product.productName ILIKE :searchTerm OR product.alternateName ILIKE :searchTerm OR product.clientProductNumber ILIKE :searchTerm OR product.din ILIKE :searchTerm OR product.npn ILIKE :searchTerm OR mahOrganization.organizationName ILIKE :searchTerm)',
                { searchTerm: `%${escapedTerm}%` },
            );
        }

        queryBuilder.andWhere('product.deletedAt IS NULL');

        // Dynamic sorting with field mapping
        const sortField = this.mapSortField(sortBy);
        queryBuilder.orderBy(sortField, sortOrder);

        queryBuilder.skip(offset).take(limit);

        const [items, totalCount] = await queryBuilder.getManyAndCount();

        return {
            items,
            meta: {
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: page,
                limit,
            },
        };
    }

    private mapSortField(sortBy?: string): string {
        const fieldMap: Record<string, string> = {
            productName: 'product.productName',
            mahOrganizationName: 'mahOrganization.organizationName',
            dosageForm: 'product.dosageForm',
            din: 'product.din',
            discontinuationStatus: 'product.discontinuationStatus',
            updatedAt: 'product.updatedAt',
        };

        if (sortBy && fieldMap[sortBy]) {
            return fieldMap[sortBy];
        }

        return 'product.productName';
    }

    /**
     * Retrieves a single product by its ID.
     *
     * @param id - The unique identifier of the product to retrieve
     * @returns Promise containing the product entity
     * @throws {NotFoundException} When product with the specified ID is not found
     */
    async findOne(id: string): Promise<ProductEntity> {
        const product = await this.productRepository.findOneExtended({
            where: { id },
        });

        if (!product) {
            throw new NotFoundException(`Product with ID "${id}" not found`);
        }

        return await this.attachClientInformationRecord(product);
    }

    async getApprovedCarriers(productId: string): Promise<any[]> {
        await this.findOne(productId);

        const rows = await this.productRepository.manager.query(
            `SELECT
                spc.id,
                spc.product_id AS "productId",
                spc.warehouse_detail_id AS "warehouseDetailId",
                spc.direction AS "direction",
                spc.controlled_temp_shipping_used AS "controlledTempShippingUsed",
                spc.container_or_vehicle_type AS "containerOrVehicleType",
                spc.temp_data_loggers_used AS "tempDataLoggersUsed",
                spc.logger_type AS "loggerType",
                spc.logger_location AS "loggerLocation",
                spc.heated_service_required AS "heatedServiceRequired",
                spc.heated_service_date_range AS "heatedServiceDateRange",
                spc.protect_from_freezing_required AS "protectFromFreezingRequired",
                spc.transportation_provider_name AS "transportationProviderName",
                spc.logistics_contact_id AS "logisticsContactId",
                spc.notes AS "notes",
                spc.created_at AS "createdAt",
                spc.updated_at AS "updatedAt",
                wd.warehouse_name AS "warehouseName",
                wd.client_information_record_id AS "clientInformationRecordId",
                cir.client_name AS "clientName"
            FROM shipping_process_configs spc
            LEFT JOIN warehouse_details wd
                ON wd.id = spc.warehouse_detail_id
                AND wd.deleted_at IS NULL
            LEFT JOIN client_information_records cir
                ON cir.id = wd.client_information_record_id
                AND cir.deleted_at IS NULL
            WHERE spc.deleted_at IS NULL
              AND spc.product_id = $1
            ORDER BY COALESCE(wd.warehouse_name, ''), spc.direction, spc.transportation_provider_name, spc.created_at DESC`,
            [productId],
        );

        return Array.isArray(rows) ? rows : [];
    }

    async createApprovedCarrier(productId: string, data: CreateApprovedCarrierRequestDto): Promise<any> {
        await this.findOne(productId);

        const warehouseDetailId = data.warehouseDetailId;
        if (!warehouseDetailId) {
            throw new BadRequestException('warehouseDetailId is required');
        }

        const direction = (data.direction || 'OUTBOUND').toUpperCase();
        if (direction !== 'INBOUND' && direction !== 'OUTBOUND') {
            throw new BadRequestException('direction must be INBOUND or OUTBOUND');
        }

        const warehouseRows = await this.productRepository.manager.query(
            `SELECT id, client_information_record_id AS "clientInformationRecordId"
             FROM warehouse_details
             WHERE id = $1
             AND deleted_at IS NULL
             LIMIT 1`,
            [warehouseDetailId],
        );
        if (!warehouseRows?.[0]?.id) {
            throw new NotFoundException('Warehouse detail not found');
        }

        const clientRecordId = warehouseRows?.[0]?.clientInformationRecordId || null;
        if (clientRecordId) {
            const linkRows = await this.productRepository.manager.query(
                `SELECT 1
                 FROM client_information_record_products
                 WHERE client_information_record_id = $1
                   AND product_id = $2
                 LIMIT 1`,
                [clientRecordId, productId],
            );
            if (!linkRows || linkRows.length === 0) {
                throw new BadRequestException('Product is not linked to the warehouse client record');
            }
        }

        const existing = await this.productRepository.manager.query(
            `SELECT id
             FROM shipping_process_configs
             WHERE deleted_at IS NULL
               AND product_id = $1
               AND warehouse_detail_id = $2
               AND direction = $3
               AND transportation_provider_name = $4
             LIMIT 1`,
            [productId, warehouseDetailId, direction, data.transportationProviderName],
        );
        if (existing && existing.length > 0) {
            throw new ConflictException('Approved carrier already exists for this warehouse');
        }

        const inserted = await this.productRepository.manager.query(
            `INSERT INTO shipping_process_configs (
                warehouse_detail_id,
                product_id,
                direction,
                controlled_temp_shipping_used,
                temp_data_loggers_used,
                heated_service_required,
                transportation_provider_name,
                logger_type,
                notes
            )
            VALUES ($1, $2, $3, false, $4, $5, $6, $7, $8)
            RETURNING id`,
            [
                warehouseDetailId,
                productId,
                direction,
                data.tempDataLoggersUsed ?? false,
                data.heatedServiceRequired ?? false,
                data.transportationProviderName ?? null,
                data.loggerType ?? null,
                data.notes ?? null,
            ],
        );

        const createdId = inserted?.[0]?.id;
        const rows = await this.getApprovedCarriers(productId);
        return rows.find((r) => r.id === createdId) || null;
    }

    async updateApprovedCarrier(
        productId: string,
        shippingProcessConfigId: string,
        data: UpdateApprovedCarrierRequestDto,
    ): Promise<any> {
        await this.findOne(productId);

        const existingRows = await this.productRepository.manager.query(
            `SELECT id,
                    warehouse_detail_id AS "warehouseDetailId",
                    direction,
                    temp_data_loggers_used AS "tempDataLoggersUsed",
                    heated_service_required AS "heatedServiceRequired",
                    transportation_provider_name AS "transportationProviderName",
                    logger_type AS "loggerType",
                    notes
             FROM shipping_process_configs
             WHERE id = $1
               AND deleted_at IS NULL
               AND product_id = $2
             LIMIT 1`,
            [shippingProcessConfigId, productId],
        );

        if (!existingRows?.[0]?.id) {
            throw new NotFoundException('Approved carrier not found');
        }

        const currentWarehouseDetailId = existingRows[0].warehouseDetailId;
        const currentDirection = String(existingRows[0].direction || 'OUTBOUND').toUpperCase();
        const requestedDirection = data.direction ? String(data.direction).toUpperCase() : undefined;
        const nextDirection = (requestedDirection || currentDirection).toUpperCase();
        if (nextDirection !== 'INBOUND' && nextDirection !== 'OUTBOUND') {
            throw new BadRequestException('direction must be INBOUND or OUTBOUND');
        }
        const nextWarehouseDetailId = data.warehouseDetailId || currentWarehouseDetailId;

        if (data.warehouseDetailId) {
            const warehouseRows = await this.productRepository.manager.query(
                `SELECT id, client_information_record_id AS "clientInformationRecordId"
                 FROM warehouse_details
                 WHERE id = $1
                 AND deleted_at IS NULL
                 LIMIT 1`,
                [nextWarehouseDetailId],
            );
            if (!warehouseRows?.[0]?.id) {
                throw new NotFoundException('Warehouse detail not found');
            }

            const clientRecordId = warehouseRows?.[0]?.clientInformationRecordId || null;
            if (clientRecordId) {
                const linkRows = await this.productRepository.manager.query(
                    `SELECT 1
                     FROM client_information_record_products
                     WHERE client_information_record_id = $1
                       AND product_id = $2
                     LIMIT 1`,
                    [clientRecordId, productId],
                );
                if (!linkRows || linkRows.length === 0) {
                    throw new BadRequestException('Product is not linked to the warehouse client record');
                }
            }
        }

        // If either warehouse or direction changes, enforce uniqueness (product_id, warehouse_detail_id, direction)
        if (data.warehouseDetailId || data.direction) {
            const dupe = await this.productRepository.manager.query(
                `SELECT id
                 FROM shipping_process_configs
                 WHERE deleted_at IS NULL
                   AND product_id = $1
                   AND warehouse_detail_id = $2
                   AND direction = $3
                   AND id <> $4
                   AND transportation_provider_name = $5
                 LIMIT 1`,
                [
                    productId,
                    nextWarehouseDetailId,
                    nextDirection,
                    shippingProcessConfigId,
                    data.transportationProviderName,
                ],
            );
            if (dupe && dupe.length > 0) {
                throw new ConflictException('Approved carrier already exists for this warehouse');
            }
        }

        const currentTransportationProviderName = existingRows[0].transportationProviderName;
        const currentTempDataLoggersUsed = existingRows[0].tempDataLoggersUsed;
        const currentHeatedServiceRequired = existingRows[0].heatedServiceRequired;
        const currentLoggerType = existingRows[0].loggerType;
        const currentNotes = existingRows[0].notes;

        const nextTransportationProviderName =
            data.transportationProviderName !== undefined
                ? data.transportationProviderName
                : currentTransportationProviderName;
        const nextTempDataLoggersUsed =
            data.tempDataLoggersUsed !== undefined ? data.tempDataLoggersUsed : currentTempDataLoggersUsed;
        const nextHeatedServiceRequired =
            data.heatedServiceRequired !== undefined ? data.heatedServiceRequired : currentHeatedServiceRequired;
        const nextLoggerType = data.loggerType !== undefined ? data.loggerType : currentLoggerType;
        const nextNotes = data.notes !== undefined ? data.notes : currentNotes;

        await this.productRepository.manager.query(
            `UPDATE shipping_process_configs
             SET warehouse_detail_id = $1,
                 direction = $2,
                 temp_data_loggers_used = $3,
                 heated_service_required = $4,
                 transportation_provider_name = $5,
                 logger_type = $6,
                 notes = $7,
                 updated_at = NOW()
             WHERE id = $8
               AND product_id = $9
               AND deleted_at IS NULL`,
            [
                nextWarehouseDetailId,
                nextDirection,
                nextTempDataLoggersUsed ?? false,
                nextHeatedServiceRequired ?? false,
                nextTransportationProviderName ?? null,
                nextLoggerType ?? null,
                nextNotes ?? null,
                shippingProcessConfigId,
                productId,
            ],
        );

        const rows = await this.getApprovedCarriers(productId);
        return rows.find((r) => r.id === shippingProcessConfigId) || null;
    }

    async deleteApprovedCarrier(productId: string, shippingProcessConfigId: string): Promise<void> {
        await this.findOne(productId);

        const existingRows = await this.productRepository.manager.query(
            `SELECT id
             FROM shipping_process_configs
             WHERE id = $1
               AND deleted_at IS NULL
               AND product_id = $2
             LIMIT 1`,
            [shippingProcessConfigId, productId],
        );

        if (!existingRows?.[0]?.id) {
            throw new NotFoundException('Approved carrier not found');
        }

        await this.productRepository.manager.query(
            `UPDATE shipping_process_configs
             SET deleted_at = NOW()
             WHERE id = $1
               AND product_id = $2
               AND deleted_at IS NULL`,
            [shippingProcessConfigId, productId],
        );
    }

    /**
     * Retrieves a single product by its ID along with its MAH organization data.
     * Demonstrates hierarchical module composition across organizational boundaries.
     *
     * @param id - The unique identifier of the product to retrieve
     * @returns Promise containing the product entity with associated MAH organization data
     * @throws {NotFoundException} When product with the specified ID is not found
     */
    async findOneWithMah(id: string): Promise<ProductEntity & { mahOrganization?: any }> {
        const product = await this.findOne(id);

        if (product.mahOrganizationId) {
            const mahOrganization = await this.organizationService.findOne(product.mahOrganizationId);
            return { ...product, mahOrganization };
        }

        return product;
    }

    /**
     * Updates an existing product with new data.
     *
     * @param id - The unique identifier of the product to update
     * @param data - Partial product entity data to update
     * @returns Promise containing the updated product entity
     * @throws {NotFoundException} When product with the specified ID is not found
     */
    async update(id: string, data: Partial<ProductEntity>): Promise<ProductEntity> {
        const { clientInformationRecordId, ...productData } = data as any;

        const product = await this.findOne(id);
        Object.assign(product, productData);
        const saved = (await this.productRepository.save(product as any)) as unknown as ProductEntity;

        await this.setClientInformationRecordLink(id, clientInformationRecordId);
        return await this.findOne(saved.id);
    }

    /**
     * Removes a product from the database.
     *
     * @param id - The unique identifier of the product to remove
     * @returns Promise that resolves when the product is removed
     * @throws {NotFoundException} When product with the specified ID is not found
     */
    async remove(id: string): Promise<void> {
        const product = await this.productRepository.findOne({
            where: { id },
            relations: [
                'productOrganizationRoles',
                'testingRequirements',
                'specifications',
                'packagingComponents',
                'changeControlForms',
                'deviations',
                'batchRecords',
            ],
        });

        if (!product) {
            throw new NotFoundException(`Product with ID "${id}" not found`);
        }

        await this.productRepository.softRemove(product);
    }

    /**
     * Process and store MPD document - upload to S3 and send to ML pipeline
     */
    async processAndStoreDocument(uploadedBy: string, file: Express.Multer.File | undefined): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        // Create document record first
        const doc = await this.mpdDocumentsRepository.save({
            uploadedBy,
            type: 'MasterProductDatabase',
            filename: file.originalname,
            mimeType: file.mimetype,
            storageUri: null, // Will be updated after S3 upload
            uploadedAt: new Date(),
            parseStatus: 'Pending',
        } as any);

        try {
            // Upload to S3
            const { storageUri, sha256 } = await this.s3Service.uploadDocument({
                type: 'mpd',
                file,
                documentId: doc.id,
            });

            // Update document with S3 URI and hash
            await this.mpdDocumentsRepository.update(
                { id: doc.id } as any,
                {
                    storageUri,
                    sha256,
                } as any,
            );

            this.logger.log(`MPD document uploaded to S3: ${doc.id}, URI: ${storageUri}`);

            // Send to ML pipeline for processing
            const callbackUrl = `${this.mlPipelineService['backendUrl']}/api/v1/products/documents/${doc.id}/ml-callback`;

            const mlResponse = await this.mlPipelineService.processDocument({
                documentId: doc.id,
                storageUri,
                documentType: 'MasterProductDatabase',
                callbackUrl,
            });

            // Update parse status with job ID
            await this.mpdDocumentsRepository.update(
                { id: doc.id } as any,
                {
                    parseStatus: 'Parsing',
                    mlJobId: mlResponse.jobId,
                    mlJobStatus: 'PENDING',
                    mlProcessingStartedAt: new Date(),
                } as any,
            );

            this.logger.log(`MPD document sent to ML pipeline: ${doc.id}, Job ID: ${mlResponse.jobId}`);

            return {
                documentId: doc.id,
                documentType: 'MasterProductDatabase',
                status: 'processing',
                mlJobId: mlResponse.jobId,
                message: 'Document uploaded and sent to ML pipeline for processing',
            };
        } catch (error) {
            // If upload or ML submission fails, mark document as failed
            await this.mpdDocumentsRepository.update({ id: doc.id } as any, { parseStatus: 'Failed' } as any);

            this.logger.error(`Failed to process MPD document ${doc.id}: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Handle ML pipeline callback with parsed results
     */
    async handleMLCallback(documentId: string, payload: any): Promise<any> {
        this.logger.log(`Received ML callback for MPD document ${documentId}: ${JSON.stringify(payload)}`);

        const doc = await this.mpdDocumentsRepository.findOne({ where: { id: documentId } as any });
        if (!doc) {
            throw new BadRequestException('Document not found');
        }

        // Validate callback payload
        if (!this.mlPipelineService.validateCallbackPayload(payload)) {
            throw new BadRequestException('Invalid callback payload');
        }

        // Handle FAILED status
        if (payload.status === 'FAILED' || payload.status === 'REJECTED') {
            const extractedErrorMessage =
                this.extractMlErrorMessage(payload.errorMessage || payload.rejectionReason) ||
                'Processing failed. Please try again.';

            const alreadyFailedOnce =
                ((doc as any).mlJobStatus === 'FAILED' || (doc as any).mlJobStatus === 'REJECTED') &&
                !!(doc as any).mlProcessingCompletedAt;

            if (alreadyFailedOnce) {
                this.logger.warn(
                    `Duplicate failure callback ignored for MPD document ${documentId} (status=${payload.status})`,
                );
                return {
                    status: 'failed',
                    message: (doc as any).mlErrorMessage || extractedErrorMessage,
                };
            }

            await this.mpdDocumentsRepository.update(
                { id: documentId } as any,
                {
                    parseStatus: 'Failed',
                    mlJobStatus: payload.status,
                    mlProcessingCompletedAt: new Date(),
                    mlErrorMessage: extractedErrorMessage,
                } as any,
            );

            if ((doc as any).uploadedBy) {
                await this.createNotification((doc as any).uploadedBy, {
                    type:
                        payload.status === 'REJECTED'
                            ? NotificationType.DOCUMENT_PROCESSING_REJECTED
                            : NotificationType.DOCUMENT_PROCESSING_FAILED,
                    title: `Document processing ${payload.status === 'REJECTED' ? 'rejected' : 'failed'} (MPD)`,
                    message: `${doc.filename} • ${extractedErrorMessage}`,
                    actionUrl: '/mpd/products',
                    metadata: { entityType: 'MPD', documentId, mlJobId: doc.mlJobId, status: payload.status },
                });
                console.log(`Notification created for MPD document ${documentId}: ${extractedErrorMessage}`);
            }

            this.logger.error(
                `ML processing failed for MPD document ${documentId}: ${extractedErrorMessage}`,
            );
            return { status: 'failed', message: extractedErrorMessage };
        }

        // Handle COMPLETED status
        if (payload.status === 'COMPLETED') {
            const alreadyCompletedOnce =
                (doc as any).mlJobStatus === 'COMPLETED' ||
                (doc as any).parseStatus === 'Parsed' ||
                !!(doc as any).parsedAt;

            if (alreadyCompletedOnce) {
                this.logger.warn(`Duplicate completed callback ignored for MPD document ${documentId}`);
                return {
                    status: 'success',
                    confidence: (doc as any).confidence ? (doc as any).confidence * 100 : undefined,
                };
            }

            try {
                // Download extracted data from S3
                if (!payload.resultUrl) {
                    throw new Error('Missing resultUrl in callback payload');
                }

                this.logger.log(`Downloading extracted data from: ${payload.resultUrl}`);
                const extractedData = await this.s3Service.downloadJson(payload.resultUrl);

                // Store extracted data in database
                await this.storeExtractedData(extractedData);

                // Update document and mark as parsed
                const confidenceDecimal = payload.confidence ? payload.confidence / 100 : null;
                await this.mpdDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        parsedAt: new Date(),
                        parseStatus: 'Parsed',
                        confidence: confidenceDecimal,
                        mlJobStatus: 'COMPLETED',
                        mlProcessingCompletedAt: new Date(),
                        mlValidationStatus: payload.validationResult?.validation_status || null,
                    } as any,
                );

                if ((doc as any).uploadedBy) {
                    await this.createNotification((doc as any).uploadedBy, {
                        type: NotificationType.DOCUMENT_PROCESSING_COMPLETED,
                        title: 'Document processing completed (MPD)',
                        message: `${doc.filename}`,
                        actionUrl: '/mpd/products',
                        metadata: { entityType: 'MPD', documentId, mlJobId: doc.mlJobId, status: 'COMPLETED', confidence: payload.confidence },
                    });
                }

                this.logger.log(`Successfully processed ML callback for MPD document ${documentId}`);

                return {
                    status: 'success',
                    confidence: payload.confidence,
                };
            } catch (error) {
                this.logger.error(`Failed to process extracted data: ${error.message}`, error.stack);

                await this.mpdDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        parseStatus: 'Failed',
                        mlJobStatus: 'FAILED',
                        mlProcessingCompletedAt: new Date(),
                        mlErrorMessage: `Failed to process extracted data: ${error.message}`,
                    } as any,
                );

                if ((doc as any).uploadedBy) {
                    await this.createNotification((doc as any).uploadedBy, {
                        type: NotificationType.DOCUMENT_PROCESSING_FAILED,
                        title: 'Document processing failed (MPD)',
                        message: `${doc.filename} • We couldn\'t save extracted data. Please retry import or contact support.`,
                        actionUrl: '/mpd/products',
                        metadata: { entityType: 'MPD', documentId, mlJobId: doc.mlJobId, status: 'FAILED', errorMessage: error.message },
                    });
                }

                throw error;
            }
        }

        return { status: 'unknown' };
    }

    private tryParseJson(value: string): any | null {
        try {
            return JSON.parse(value);
        } catch {
            return null;
        }
    }

    private extractMlErrorMessage(raw: unknown): string | undefined {
        if (!raw) {
            return undefined;
        }

        if (typeof raw === 'string') {
            const trimmed = raw.trim();

            const asJson = this.tryParseJson(trimmed);
            if (asJson && typeof asJson.errorMessage === 'string') {
                return asJson.errorMessage;
            }

            const firstBrace = trimmed.indexOf('{');
            const lastBrace = trimmed.lastIndexOf('}');
            if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
                const jsonSlice = trimmed.slice(firstBrace, lastBrace + 1);
                const parsed = this.tryParseJson(jsonSlice);
                if (parsed && typeof parsed.errorMessage === 'string') {
                    return parsed.errorMessage;
                }
            }

            return trimmed;
        }

        if (typeof raw === 'object') {
            const obj = raw as Record<string, any>;
            if (typeof obj.errorMessage === 'string') {
                return obj.errorMessage;
            }
            if (typeof obj.message === 'string') {
                return obj.message;
            }
        }

        return undefined;
    }

    private async createNotification(
        userId: string,
        data: {
            type: NotificationType;
            title: string;
            message: string;
            actionUrl?: string;
            metadata?: Record<string, any>;
        },
    ): Promise<void> {
        try {
            await this.notificationService.create({
                userId,
                type: data.type,
                category: NotificationCategory.DOCUMENT_WORKFLOW,
                priority:
                    data.type === NotificationType.DOCUMENT_PROCESSING_COMPLETED
                        ? NotificationPriority.NORMAL
                        : NotificationPriority.HIGH,
                title: data.title,
                message: data.message,
                metadata: data.metadata,
                actionUrl: data.actionUrl,
            });
        } catch (error) {
            this.logger.debug(`Skipping notification for userId=${userId}: ${error?.message || error}`);
        }
    }

    /**
     * Get an MPD document by ID
     */
    async getDocumentById(documentId: string) {
        return await this.mpdDocumentsRepository.findOne({ where: { id: documentId } as any });
    }

    /**
     * Cancel ML processing job for an MPD document
     */
    async cancelMLJob(documentId: string): Promise<any> {
        const doc = await this.mpdDocumentsRepository.findOne({ where: { id: documentId } as any });

        if (!doc) {
            throw new NotFoundException('Document not found');
        }

        // Check if document is in a cancellable state
        if (doc.mlJobStatus !== 'PENDING' && doc.mlJobStatus !== 'RUNNING') {
            throw new BadRequestException(`Cannot cancel job with status: ${doc.mlJobStatus}. Only PENDING or RUNNING jobs can be cancelled.`);
        }

        if (!doc.mlJobId) {
            throw new BadRequestException('Document has no ML job ID');
        }

        try {
            // Stop the Step Functions execution
            const region = this.configService.get('AWS_REGION', 'eu-central-1');
            const endpoint = this.configService.get('AWS_ENDPOINT_URL');

            const awsConfig: any = {
                region,
                endpoint,
            };

            // Only use explicit credentials for local development (LocalStack)
            if (endpoint) {
                awsConfig.credentials = {
                    accessKeyId: this.configService.get('AWS_ACCESS_KEY_ID', 'test'),
                    secretAccessKey: this.configService.get('AWS_SECRET_ACCESS_KEY', 'test'),
                };
            }

            const sfnClient = new SFNClient(awsConfig);

            // Get state machine ARN from config and construct execution ARN
            const stateMachineArn = this.configService.get<string>(
                'EXTRACTION_STATE_MACHINE_ARN',
                'arn:aws:states:eu-central-1:000000000000:stateMachine:ocr-llm-pipeline' // LocalStack default
            );

            // Replace 'stateMachine' with 'execution' and append job ID
            const executionArn = stateMachineArn.replace(':stateMachine:', ':execution:') + `:${doc.mlJobId}`;

            const command = new StopExecutionCommand({
                executionArn,
                error: 'CancelledByUser',
                cause: 'User requested cancellation',
            });

            await sfnClient.send(command);

            this.logger.log(`Cancelled Step Functions execution for document ${documentId}, job ${doc.mlJobId}`);

            // Update document status
            await this.mpdDocumentsRepository.update(
                { id: documentId } as any,
                {
                    mlJobStatus: 'CANCELLED',
                    mlErrorMessage: 'Processing cancelled by user',
                    mlProcessingCompletedAt: new Date(),
                    parseStatus: 'Cancelled',
                } as any,
            );

            return {
                message: 'ML processing job cancelled successfully',
                documentId,
                mlJobStatus: 'CANCELLED',
            };
        } catch (error) {
            this.logger.error(`Failed to cancel ML job for document ${documentId}: ${error.message}`, error.stack);
            throw new BadRequestException(`Failed to cancel ML job: ${error.message}`);
        }
    }

    /**
     * Get all MPD documents with their processing status
     */
    async getAllDocuments(): Promise<any[]> {
        const documents = await this.mpdDocumentsRepository.find({
            order: { uploadedAt: 'DESC' } as any,
        });

        return documents.map((doc: any) => ({
            id: doc.id,
            documentId: doc.id,
            filename: doc.filename,
            mimeType: doc.mimeType,
            parseStatus: doc.parseStatus,
            mlJobStatus: doc.mlJobStatus,
            mlJobId: doc.mlJobId,
            mlErrorMessage: doc.mlErrorMessage,
            confidence: doc.confidence,
            uploadedAt: doc.uploadedAt,
            parsedAt: doc.parsedAt,
            mlProcessingStartedAt: doc.mlProcessingStartedAt,
            mlProcessingCompletedAt: doc.mlProcessingCompletedAt,
            createdAt: doc.createdAt,
            updatedAt: doc.updatedAt,
        }));
    }

    async processAndStoreApprovedCarrierDocument(
        clientRecordId: string,
        uploadedBy: string,
        file: Express.Multer.File | undefined,
    ): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        const doc = await this.approvedCarrierDocumentsRepository.save({
            uploadedBy,
            clientInformationRecordId: clientRecordId,
            type: 'ApprovedCarrier',
            filename: file.originalname,
            mimeType: file.mimetype,
            storageUri: null,
            uploadedAt: new Date(),
            parseStatus: 'Pending',
        } as any);

        try {
            const { storageUri, sha256 } = await this.s3Service.uploadDocument({
                type: 'approved-carrier',
                file,
                clientRecordId,
                documentId: doc.id,
            });

            await this.approvedCarrierDocumentsRepository.update(
                { id: doc.id } as any,
                {
                    storageUri,
                    sha256,
                } as any,
            );

            const callbackUrl = `${this.mlPipelineService['backendUrl']}/api/v1/products/approved-carriers/documents/${doc.id}/ml-callback`;

            const mlResponse = await this.mlPipelineService.processDocument({
                documentId: doc.id,
                storageUri,
                documentType: 'ApprovedCarrier',
                callbackUrl,
            });

            await this.approvedCarrierDocumentsRepository.update(
                { id: doc.id } as any,
                {
                    parseStatus: 'Parsing',
                    mlJobId: mlResponse.jobId,
                    mlJobStatus: 'PENDING',
                    mlProcessingStartedAt: new Date(),
                } as any,
            );

            return {
                documentId: doc.id,
                clientRecordId,
                documentType: 'ApprovedCarrier',
                status: 'processing',
                mlJobId: mlResponse.jobId,
                message: 'Document uploaded and sent to ML pipeline for processing',
            };
        } catch (error) {
            await this.approvedCarrierDocumentsRepository.update(
                { id: doc.id } as any,
                { parseStatus: 'Failed' } as any,
            );
            this.logger.error(`Failed to process Approved Carrier document ${doc.id}: ${error.message}`, error.stack);
            throw error;
        }
    }

    async getApprovedCarrierDocumentById(documentId: string) {
        return await this.approvedCarrierDocumentsRepository.findOne({ where: { id: documentId } as any });
    }

    async processAndStoreFinishedProductSpecificationDocument(
        productId: string,
        uploadedBy: string,
        file: Express.Multer.File | undefined,
    ): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        await this.findOne(productId);

        const doc = await this.finishedProductSpecificationDocumentsRepository.save({
            productId,
            uploadedBy,
            type: 'FinishedProductSpecification',
            filename: file.originalname,
            mimeType: file.mimetype,
            storageUri: null,
            uploadedAt: new Date(),
            parseStatus: 'Pending',
        } as any);

        try {
            const { storageUri, sha256 } = await this.s3Service.uploadDocument({
                type: 'finished-product-specification',
                file,
                productId,
                documentId: doc.id,
            });

            await this.finishedProductSpecificationDocumentsRepository.update(
                { id: doc.id } as any,
                {
                    storageUri,
                    sha256,
                } as any,
            );

            // Fetch existing test methods for this product to provide as context
            const existingTestMethods: Array<{
                test_method: string;
                test_description: string | null;
                test_specifications: string | null;
            }> = await this.productRepository.manager.query(
                `SELECT
                    test_method,
                    test_description,
                    test_specifications
                 FROM product_testing_requirements
                 WHERE product_id = $1
                   AND deleted_at IS NULL
                 ORDER BY test_method`,
                [productId],
            );

            // Build extraction context for ML pipeline
            const extractionContext = {
                product_id: productId,
                expected_test_methods: existingTestMethods.map((tm) => ({
                    test_method: tm.test_method,
                    test_description: tm.test_description || '',
                    current_specification: tm.test_specifications || '',
                })),
            };

            this.logger.log(
                `Sending ${existingTestMethods.length} expected test methods as context for document ${String(doc.id)}`,
            );

            const callbackUrl = `${this.mlPipelineService['backendUrl']}/api/v1/products/finished-product-specifications/documents/${doc.id}/ml-callback`;

            // Load base schema and enrich it with expected test methods
            const schemaWithContext = await this.mlPipelineService.loadAndEnrichSchema('FinishedProductSpecification', {
                expected_test_methods: extractionContext.expected_test_methods,
            });

            this.logger.log(
                `Injected ${extractionContext.expected_test_methods.length} test methods into extraction schema`,
            );

            // Send document to ML pipeline with custom schema
            const mlResponse = await this.mlPipelineService.processDocumentWithCustomSchema(
                {
                    documentId: doc.id,
                    storageUri,
                    documentType: 'FinishedProductSpecification',
                    callbackUrl,
                },
                schemaWithContext,
            );

            await this.finishedProductSpecificationDocumentsRepository.update(
                { id: doc.id } as any,
                {
                    parseStatus: 'Parsing',
                    mlJobId: mlResponse.jobId,
                    mlJobStatus: 'PENDING',
                    mlProcessingStartedAt: new Date(),
                } as any,
            );

            return {
                documentId: doc.id,
                productId,
                documentType: 'FinishedProductSpecification',
                status: 'processing',
                mlJobId: mlResponse.jobId,
                expectedTestMethodsCount: existingTestMethods.length,
                message: 'Document uploaded and sent to ML pipeline for processing with test method context',
            };
        } catch (error) {
            await this.finishedProductSpecificationDocumentsRepository.update(
                { id: doc.id } as any,
                { parseStatus: 'Failed' } as any,
            );
            this.logger.error(
                `Failed to process Finished Product Specification document ${doc.id}: ${error.message}`,
                error.stack,
            );
            throw error;
        }
    }

    async getFinishedProductSpecificationDocumentById(documentId: string) {
        return await this.finishedProductSpecificationDocumentsRepository.findOne({ where: { id: documentId } as any });
    }

    async handleFinishedProductSpecificationMLCallback(documentId: string, payload: any): Promise<any> {
        this.logger.log(
            `Received ML callback for Finished Product Specification document ${documentId}: ${JSON.stringify(payload)}`,
        );

        const doc = await this.finishedProductSpecificationDocumentsRepository.findOne({
            where: { id: documentId } as any,
        });
        if (!doc) {
            throw new BadRequestException('Document not found');
        }

        if (!this.mlPipelineService.validateCallbackPayload(payload)) {
            throw new BadRequestException('Invalid callback payload');
        }

        if (payload.status === 'FAILED' || payload.status === 'REJECTED') {
            const extractedErrorMessage =
                this.extractMlErrorMessage(payload.errorMessage || payload.rejectionReason) ||
                'Processing failed. Please try again.';

            const alreadyFailedOnce =
                ((doc as any).mlJobStatus === 'FAILED' || (doc as any).mlJobStatus === 'REJECTED') &&
                !!(doc as any).mlProcessingCompletedAt;

            if (alreadyFailedOnce) {
                this.logger.warn(
                    `Duplicate failure callback ignored for Finished Product Specification document ${documentId} (status=${payload.status})`,
                );
                return {
                    status: 'failed',
                    message: (doc as any).mlErrorMessage || extractedErrorMessage,
                };
            }

            await this.finishedProductSpecificationDocumentsRepository.update(
                { id: documentId } as any,
                {
                    parseStatus: 'Failed',
                    mlJobStatus: payload.status,
                    mlProcessingCompletedAt: new Date(),
                    mlErrorMessage: extractedErrorMessage,
                } as any,
            );

            if ((doc as any).uploadedBy) {
                await this.createNotification((doc as any).uploadedBy, {
                    type:
                        payload.status === 'REJECTED'
                            ? NotificationType.DOCUMENT_PROCESSING_REJECTED
                            : NotificationType.DOCUMENT_PROCESSING_FAILED,
                    title: `Document processing ${payload.status === 'REJECTED' ? 'rejected' : 'failed'} (Finished Product Specification)`,
                    message: `${doc.filename} • ${extractedErrorMessage}`,
                    actionUrl: `/mpd/products/${doc.productId}?tab=specifications`,
                    metadata: { entityType: 'FINISHED_PRODUCT_SPECIFICATION', documentId, mlJobId: doc.mlJobId, status: payload.status, productId: doc.productId },
                });
            }
            return { status: 'failed', message: extractedErrorMessage };
        }

        if (payload.status === 'COMPLETED') {
            try {
                if (!payload.resultUrl) {
                    throw new Error('Missing resultUrl in callback payload');
                }

                const extractedData = await this.s3Service.downloadJson(payload.resultUrl);

                // Use new context-aware extraction format
                const extractedSpecs = extractedData?.extracted_specifications || [];
                const unmatchedRows = extractedData?.unmatched_rows || [];
                const extractionNotes = extractedData?.metadata?.extraction_notes;

                this.logger.log(
                    `Processing ${extractedSpecs.length} matched specifications and ${unmatchedRows.length} unmatched rows`,
                );

                let updatedCount = 0;
                let skippedCount = 0;

                if (Array.isArray(extractedSpecs) && extractedSpecs.length > 0) {
                    await this.productRepository.manager.transaction(async (manager) => {
                        for (const spec of extractedSpecs) {
                            const matchedTestMethod = spec?.matched_test_method;
                            const matchedTestDescription = spec?.matched_test_description;
                            const specification = spec?.specification;
                            const confidence = spec?.confidence || 1.0;
                            const notes = spec?.notes;
                            const extractedMethodText = spec?.extracted_test_method_text;
                            const extractedParameterText = spec?.extracted_parameter_text;

                            if (!matchedTestMethod || !specification) {
                                this.logger.warn('Skipping spec with missing matched_test_method or specification');
                                skippedCount++;
                                continue;
                            }

                            // Direct update using the matched_test_method (LLM already did the matching)
                            const result = await manager.query(
                                `UPDATE product_testing_requirements
                                 SET test_specifications = $1,
                                     extraction_confidence = $2,
                                     extraction_notes = $3,
                                     last_extracted_at = NOW(),
                                     extracted_from_document_id = $4,
                                     updated_at = NOW()
                                 WHERE product_id = $5
                                   AND test_method = $6
                                   AND (COALESCE(test_description, '') = COALESCE($7, ''))
                                   AND deleted_at IS NULL
                                 RETURNING id`,
                                [
                                    specification,
                                    confidence,
                                    notes,
                                    documentId,
                                    doc.productId,
                                    matchedTestMethod,
                                    matchedTestDescription,
                                ],
                            );

                            if (result && result.length > 0) {
                                updatedCount++;
                                this.logger.log(
                                    `Updated test_method="${matchedTestMethod}" test_description="${matchedTestDescription}" with spec="${specification}" (confidence: ${confidence})`,
                                );
                            } else {
                                skippedCount++;
                                this.logger.warn(
                                    `Could not find test_method="${matchedTestMethod}" test_description="${matchedTestDescription}" for product=${doc.productId}. Extracted from: "${extractedMethodText}"`,
                                );
                            }
                        }
                    });
                }

                // Log unmatched rows for manual review
                if (Array.isArray(unmatchedRows) && unmatchedRows.length > 0) {
                    this.logger.warn(
                        `Found ${unmatchedRows.length} test methods in PDF not in database: ${JSON.stringify(unmatchedRows)}`,
                    );
                }

                this.logger.log(
                    `Extraction complete: ${updatedCount} updated, ${skippedCount} skipped, ${unmatchedRows.length} unmatched`,
                );

                await this.finishedProductSpecificationDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        parsedAt: new Date(),
                        parseStatus: 'Parsed',
                        confidence: payload.confidence ? payload.confidence / 100 : null,
                        mlJobStatus: 'COMPLETED',
                        mlProcessingCompletedAt: new Date(),
                        mlValidationStatus: payload.validationResult?.validation_status || null,
                    } as any,
                );

                if ((doc as any).uploadedBy) {
                    await this.createNotification((doc as any).uploadedBy, {
                        type: NotificationType.DOCUMENT_PROCESSING_COMPLETED,
                        title: 'Document processing completed (Finished Product Specification)',
                        message: `${doc.filename}`,
                        actionUrl: `/mpd/products/${doc.productId}?tab=specifications`,
                        metadata: { entityType: 'FINISHED_PRODUCT_SPECIFICATION', documentId, mlJobId: doc.mlJobId, status: 'COMPLETED', confidence: payload.confidence, productId: doc.productId },
                    });
                }

                return {
                    status: 'success',
                    confidence: payload.confidence,
                };
            } catch (error) {
                await this.finishedProductSpecificationDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        parseStatus: 'Failed',
                        mlJobStatus: 'FAILED',
                        mlProcessingCompletedAt: new Date(),
                        mlErrorMessage: `Failed to process extracted data: ${error.message}`,
                    } as any,
                );

                if ((doc as any).uploadedBy) {
                    await this.createNotification((doc as any).uploadedBy, {
                        type: NotificationType.DOCUMENT_PROCESSING_FAILED,
                        title: 'Document processing failed (Finished Product Specification)',
                        message: `${doc.filename} • We couldn\'t save extracted data. Please retry import or contact support.`,
                        actionUrl: `/mpd/products/${doc.productId}?tab=specifications`,
                        metadata: { entityType: 'FINISHED_PRODUCT_SPECIFICATION', documentId, mlJobId: doc.mlJobId, status: 'FAILED', errorMessage: error.message, productId: doc.productId },
                    });
                }
                throw error;
            }
        }

        return { status: 'unknown' };
    }

    async handleApprovedCarrierMLCallback(documentId: string, payload: any): Promise<any> {
        this.logger.log(`Received ML callback for Approved Carrier document ${documentId}: ${JSON.stringify(payload)}`);

        const doc = await this.approvedCarrierDocumentsRepository.findOne({ where: { id: documentId } as any });
        if (!doc) {
            throw new BadRequestException('Document not found');
        }

        if (!this.mlPipelineService.validateCallbackPayload(payload)) {
            throw new BadRequestException('Invalid callback payload');
        }

        if (payload.status === 'FAILED' || payload.status === 'REJECTED') {
            const extractedErrorMessage =
                this.extractMlErrorMessage(payload.errorMessage || payload.rejectionReason) ||
                'Processing failed. Please try again.';

            const alreadyFailedOnce =
                ((doc as any).mlJobStatus === 'FAILED' || (doc as any).mlJobStatus === 'REJECTED') &&
                !!(doc as any).mlProcessingCompletedAt;

            if (alreadyFailedOnce) {
                this.logger.warn(
                    `Duplicate failure callback ignored for Approved Carrier document ${documentId} (status=${payload.status})`,
                );
                return {
                    status: 'failed',
                    message: (doc as any).mlErrorMessage || extractedErrorMessage,
                };
            }

            await this.approvedCarrierDocumentsRepository.update(
                { id: documentId } as any,
                {
                    parseStatus: 'Failed',
                    mlJobStatus: payload.status,
                    mlProcessingCompletedAt: new Date(),
                    mlErrorMessage: extractedErrorMessage,
                } as any,
            );

            if ((doc as any).uploadedBy) {
                await this.createNotification((doc as any).uploadedBy, {
                    type:
                        payload.status === 'REJECTED'
                            ? NotificationType.DOCUMENT_PROCESSING_REJECTED
                            : NotificationType.DOCUMENT_PROCESSING_FAILED,
                    title: `Document processing ${payload.status === 'REJECTED' ? 'rejected' : 'failed'} (Approved Carrier)`,
                    message: `${doc.filename} • ${extractedErrorMessage}`,
                    actionUrl: `/clients/records/${doc.clientInformationRecordId}`,
                    metadata: { entityType: 'APPROVED_CARRIER', documentId, mlJobId: doc.mlJobId, status: payload.status, clientInformationRecordId: doc.clientInformationRecordId },
                });
            }
            return { status: 'failed', message: extractedErrorMessage };
        }

        if (payload.status === 'COMPLETED') {
            try {
                if (!payload.resultUrl) {
                    throw new Error('Missing resultUrl in callback payload');
                }

                const extractedData = await this.s3Service.downloadJson(payload.resultUrl);
                await this.storeApprovedCarrierExtractedData(doc.clientInformationRecordId, extractedData);

                const confidenceDecimal = payload.confidence ? payload.confidence / 100 : null;
                await this.approvedCarrierDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        parsedAt: new Date(),
                        parseStatus: 'Parsed',
                        confidence: confidenceDecimal,
                        mlJobStatus: 'COMPLETED',
                        mlProcessingCompletedAt: new Date(),
                        mlValidationStatus: payload.validationResult?.validation_status || null,
                    } as any,
                );

                if ((doc as any).uploadedBy) {
                    await this.createNotification((doc as any).uploadedBy, {
                        type: NotificationType.DOCUMENT_PROCESSING_COMPLETED,
                        title: 'Document processing completed (Approved Carrier)',
                        message: `${doc.filename}`,
                        actionUrl: `/clients/records/${doc.clientInformationRecordId}`,
                        metadata: { entityType: 'APPROVED_CARRIER', documentId, mlJobId: doc.mlJobId, status: 'COMPLETED', confidence: payload.confidence, clientInformationRecordId: doc.clientInformationRecordId },
                    });
                }

                return {
                    status: 'success',
                    confidence: payload.confidence,
                };
            } catch (error) {
                await this.approvedCarrierDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        parseStatus: 'Failed',
                        mlJobStatus: 'FAILED',
                        mlProcessingCompletedAt: new Date(),
                        mlErrorMessage: `Failed to process extracted data: ${error.message}`,
                    } as any,
                );

                if ((doc as any).uploadedBy) {
                    await this.createNotification((doc as any).uploadedBy, {
                        type: NotificationType.DOCUMENT_PROCESSING_FAILED,
                        title: 'Document processing failed (Approved Carrier)',
                        message: `${doc.filename} • We couldn\'t save extracted data. Please retry import or contact support.`,
                        actionUrl: `/clients/records/${doc.clientInformationRecordId}`,
                        metadata: { entityType: 'APPROVED_CARRIER', documentId, mlJobId: doc.mlJobId, status: 'FAILED', errorMessage: error.message, clientInformationRecordId: doc.clientInformationRecordId },
                    });
                }
                throw error;
            }
        }

        return { status: 'unknown' };
    }

    private async storeApprovedCarrierExtractedData(clientRecordId: string, extractedData: any): Promise<void> {
        const productGroups = extractedData?.product_shipping_data;
        if (!productGroups || !Array.isArray(productGroups) || productGroups.length === 0) {
            this.logger.warn(
                `No product_shipping_data found in approved carrier extraction for client ${clientRecordId}`,
            );
            return;
        }

        await this.productRepository.manager.transaction(async (manager) => {
            for (const group of productGroups) {
                const productName = group?.product_name;
                const carriers = group?.carriers;

                if (!carriers || !Array.isArray(carriers) || carriers.length === 0) {
                    continue;
                }

                let productId: string | null = null;
                if (productName) {
                    const productRows = await manager.query(
                        `SELECT p.id
                         FROM products p
                         INNER JOIN client_information_record_products cirp ON cirp.product_id = p.id
                         WHERE cirp.client_information_record_id = $1
                         AND p.deleted_at IS NULL
                         AND (
                             LOWER(p.product_name) = LOWER($2)
                             OR LOWER(COALESCE(p.alternate_name, '')) = LOWER($2)
                         )
                         LIMIT 1`,
                        [clientRecordId, productName],
                    );
                    productId = productRows?.[0]?.id || null;
                    if (!productId) {
                        this.logger.warn(
                            `Product not found for approved carrier row. client=${clientRecordId}, product=${productName}`,
                        );
                        continue;
                    }
                }

                for (const carrier of carriers) {
                    const warehouseName = carrier?.warehouse_name;
                    const providerName = carrier?.transportation_provider_name;
                    const direction = carrier?.direction;

                    if (!warehouseName || !providerName || !direction) {
                        continue;
                    }

                    const warehouseRows = await manager.query(
                        `SELECT id FROM warehouse_details
                         WHERE client_information_record_id = $1
                         AND COALESCE(warehouse_name, '') = COALESCE($2, '')
                         AND deleted_at IS NULL
                         LIMIT 1`,
                        [clientRecordId, warehouseName || null],
                    );
                    const warehouseDetailId = warehouseRows?.[0]?.id;

                    if (!warehouseDetailId) {
                        this.logger.warn(
                            `Warehouse not found for approved carrier row. client=${clientRecordId}, warehouse=${warehouseName}`,
                        );
                        continue;
                    }

                    const heatedRaw = carrier?.heated_service_required;
                    const heatedServiceRequired =
                        typeof heatedRaw === 'string' ? heatedRaw.trim().toLowerCase() === 'yes' : false;
                    const tempDataLoggersUsed = !!carrier?.temp_data_loggers_used;
                    const loggerType = carrier?.logger_type || null;
                    const containerOrVehicleType = carrier?.container_or_vehicle_type || null;
                    const notes = carrier?.notes || null;

                    const controlledTempShippingUsed =
                        tempDataLoggersUsed ||
                        heatedServiceRequired ||
                        (typeof containerOrVehicleType === 'string' &&
                            containerOrVehicleType.toLowerCase().includes('temp'));

                    const existing = await manager.query(
                        `SELECT id FROM shipping_process_configs
                         WHERE warehouse_detail_id = $1 AND direction = $2
                         AND (product_id = $3 OR (product_id IS NULL AND $3 IS NULL))
                         AND transportation_provider_name = $4
                         AND deleted_at IS NULL
                         LIMIT 1`,
                        [warehouseDetailId, direction, productId, providerName],
                    );

                    if (existing && existing.length > 0) {
                        await manager.query(
                            `UPDATE shipping_process_configs
                             SET controlled_temp_shipping_used = $1,
                                 container_or_vehicle_type = $2,
                                 temp_data_loggers_used = $3,
                                 logger_type = $4,
                                 heated_service_required = $5,
                                 transportation_provider_name = $6,
                                 notes = $7,
                                 updated_at = NOW()
                             WHERE id = $8`,
                            [
                                controlledTempShippingUsed,
                                containerOrVehicleType,
                                tempDataLoggersUsed,
                                loggerType,
                                heatedServiceRequired,
                                providerName,
                                notes,
                                existing[0].id,
                            ],
                        );
                    } else {
                        await manager.query(
                            `INSERT INTO shipping_process_configs
                             (warehouse_detail_id, product_id, direction, controlled_temp_shipping_used,
                              container_or_vehicle_type, temp_data_loggers_used, logger_type,
                              heated_service_required, transportation_provider_name, notes)
                             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                            [
                                warehouseDetailId,
                                productId,
                                direction,
                                controlledTempShippingUsed,
                                containerOrVehicleType,
                                tempDataLoggersUsed,
                                loggerType,
                                heatedServiceRequired,
                                providerName,
                                notes,
                            ],
                        );
                    }
                }
            }
        });

        this.logger.log('Approved carrier data extraction completed successfully');
    }

    /**
     * Store extracted data from ML pipeline into database tables
     */
    async storeExtractedData(extractedData: any): Promise<void> {
        this.logger.log(`Storing extracted MPD data`);

        await this.productRepository.manager.transaction(async (manager) => {
            const organizationMap = new Map<string, string>();
            const processedProductIds: string[] = [];

            // Extract client organization ID if client_organization_name is provided
            let clientOrganizationId: string | null = null;
            if (extractedData.client_organization_name) {
                const clientOrgResult = await manager.query(
                    `SELECT id FROM organizations
                     WHERE LOWER(organization_name) = LOWER($1)
                     AND organization_type = 'CLIENT'
                     AND deleted_at IS NULL
                     LIMIT 1`,
                    [extractedData.client_organization_name],
                );

                if (clientOrgResult && clientOrgResult.length > 0) {
                    clientOrganizationId = clientOrgResult[0].id;
                    this.logger.log(
                        `Found client organization: ${extractedData.client_organization_name} with ID: ${clientOrganizationId}`,
                    );
                } else {
                    this.logger.warn(`Client organization not found: ${extractedData.client_organization_name}`);
                }
            }

            if (extractedData.products && Array.isArray(extractedData.products)) {
                for (const productOrEntry of extractedData.products) {
                    if (!productOrEntry?.product_name) {
                        continue;
                    }

                    if (productOrEntry.variants && Array.isArray(productOrEntry.variants)) {
                        for (const variant of productOrEntry.variants) {
                            await this.processVariant(
                                productOrEntry.product_name,
                                productOrEntry.alternate_name || null,
                                variant,
                                organizationMap,
                                processedProductIds,
                                manager,
                            );
                        }
                        continue;
                    }

                    await this.processVariant(
                        productOrEntry.product_name,
                        productOrEntry.alternate_name || null,
                        productOrEntry,
                        organizationMap,
                        processedProductIds,
                        manager,
                    );
                }
            }

            // Associate products with client information record if client organization was found
            if (clientOrganizationId && processedProductIds.length > 0) {
                await this.associateProductsWithClientRecord(clientOrganizationId, processedProductIds, manager);
            }

            this.logger.log(`Successfully stored all extracted MPD data`);
        });
    }

    private async processVariant(
        productBrandName: string,
        alternateName: string | null,
        variant: any,
        organizationMap: Map<string, string>,
        processedProductIds: string[],
        manager: any,
    ): Promise<void> {
        await this.processOrganizationsFromVariant(variant, organizationMap, manager);

        const productId = await this.processProductFromVariant(
            productBrandName,
            alternateName,
            variant,
            organizationMap,
            manager,
        );
        if (!productId) {
            return;
        }

        if (!processedProductIds.includes(productId)) {
            processedProductIds.push(productId);
        }

        await this.processProductOrganizationRoles(variant, productId, organizationMap, manager);

        const hasVariantSpecificationFields =
            !!variant.finished_product_specification?.number ||
            !!variant.finished_product_specification?.revision ||
            !!variant.confirmatory_testing_revision ||
            (variant.master_manufacturing_documents &&
                Array.isArray(variant.master_manufacturing_documents) &&
                variant.master_manufacturing_documents.length > 0);

        if (variant.specifications || hasVariantSpecificationFields) {
            await this.processSpecifications(variant.specifications || {}, productId, variant, manager);
        }

        const packagingComponentsToProcess: any[] = [];
        if (variant.packaging_components && Array.isArray(variant.packaging_components)) {
            packagingComponentsToProcess.push(...variant.packaging_components);
        }

        if (
            variant.master_packaging_documents &&
            Array.isArray(variant.master_packaging_documents) &&
            variant.master_packaging_documents.length > 0
        ) {
            for (const doc of variant.master_packaging_documents) {
                if (!doc) continue;
                packagingComponentsToProcess.unshift({
                    component_type: 'Master Packaging Document',
                    item_code: doc.number || 'NA',
                    revision: doc.revision || null,
                    review_date: doc.effective_date || null,
                });
            }
        }

        if (
            variant.primary_label_item_codes &&
            Array.isArray(variant.primary_label_item_codes) &&
            variant.primary_label_item_codes.length > 0
        ) {
            for (const item of variant.primary_label_item_codes) {
                if (!item) continue;
                packagingComponentsToProcess.unshift({
                    component_type: 'Primary Label',
                    item_code: item.code || 'NA',
                    revision: item.revision || null,
                });
            }
        }

        if (variant.ifu_codes && Array.isArray(variant.ifu_codes) && variant.ifu_codes.length > 0) {
            for (const item of variant.ifu_codes) {
                if (!item) continue;
                packagingComponentsToProcess.unshift({
                    component_type: 'IFU',
                    item_code: item.code || 'NA',
                    revision: item.revision || null,
                });
            }
        }

        if (packagingComponentsToProcess.length > 0) {
            await this.processPackagingComponents(packagingComponentsToProcess, productId, manager);
        }

        if (variant.specifications && variant.specifications.tests && Array.isArray(variant.specifications.tests)) {
            await this.processTestingRequirements(variant.specifications.tests, productId, organizationMap, manager);
        }

        if (variant.test_specifications && Array.isArray(variant.test_specifications)) {
            await this.processTestingRequirements(variant.test_specifications, productId, organizationMap, manager);
        }

        if (variant.preservatives && Array.isArray(variant.preservatives)) {
            await this.processPreservatives(variant.preservatives, productId, manager);
        }

        if (variant.process_validations && Array.isArray(variant.process_validations)) {
            await this.processProcessValidations(variant.process_validations, productId, manager);
        }
    }

    /**
     * Helper: Process organizations from variant fields
     */
    private async processOrganizationsFromVariant(
        variant: any,
        organizationMap: Map<string, string>,
        manager: any,
    ): Promise<void> {
        const mahOrg = variant.mah || variant.din_npn_owner;
        if (mahOrg?.organization_name) {
            await this.processOrganization(
                mahOrg.organization_name,
                OrganizationType.MAH,
                mahOrg.address,
                organizationMap,
                manager,
            );
        }

        for (const orgField of ProductService.ORG_FIELD_MAPPINGS) {
            const fieldValue = variant[orgField.field];
            if (!fieldValue) continue;

            if (Array.isArray(fieldValue)) {
                for (const entry of fieldValue) {
                    if (!entry) continue;
                    const org = entry.organization ? entry.organization : entry;
                    if (org?.organization_name) {
                        await this.processOrganization(
                            org.organization_name,
                            orgField.type,
                            org.address,
                            organizationMap,
                            manager,
                        );
                    } else if (typeof entry === 'string') {
                        await this.processOrganization(entry, orgField.type, null, organizationMap, manager);
                    }
                }
            } else if (fieldValue.organization_name) {
                await this.processOrganization(
                    fieldValue.organization_name,
                    orgField.type,
                    fieldValue.address,
                    organizationMap,
                    manager,
                );
            }
            // Handle string format (fallback)
            else if (typeof fieldValue === 'string') {
                await this.processOrganization(fieldValue, orgField.type, null, organizationMap, manager);
            }
        }
    }

    /**
     * Helper: Process a single organization (create or find by name)
     */
    private async processOrganization(
        orgName: string,
        orgType: OrganizationType,
        address: any,
        organizationMap: Map<string, string>,
        manager: any,
    ): Promise<void> {
        if (!orgName || organizationMap.has(orgName)) {
            return;
        }

        // First, try to find existing organization case-insensitively
        const existing = await manager.query(
            `SELECT id FROM organizations WHERE LOWER(organization_name) = LOWER($1) AND deleted_at IS NULL LIMIT 1`,
            [orgName],
        );

        let orgId: string;
        if (existing && existing.length > 0) {
            // Organization exists, update address if provided
            orgId = existing[0].id;
            if (address && (address.raw_full_address || address.street_address)) {
                await manager.query(
                    `UPDATE organizations
                     SET address = $1, country = $2, updated_at = NOW()
                     WHERE id = $3`,
                    [address.raw_full_address || address.street_address || null, address.country || null, orgId],
                );
            }
        } else {
            // Insert new organization
            const result = await manager.query(
                `INSERT INTO organizations (organization_name, organization_type, address, country)
                 VALUES ($1, $2, $3, $4)
                 RETURNING id`,
                [
                    orgName,
                    orgType,
                    address?.raw_full_address || address?.street_address || null,
                    address?.country || null,
                ],
            );
            orgId = result[0].id;
        }

        organizationMap.set(orgName, orgId);
    }

    /**
     * Helper: Process product from variant
     * Note: Each variant is identified by its unique product_number (client_product_number).
     * If product_number is provided, we use it for upsert to ensure variants are stored separately.
     * If product_number is missing, we fall back to product_name to avoid creating duplicates.
     */
    private async processProductFromVariant(
        productBrandName: string,
        alternateName: string | null,
        variant: any,
        organizationMap: Map<string, string>,
        manager: any,
    ): Promise<string | null> {
        if (!productBrandName) {
            return null;
        }

        const clientProductNumber = variant.fabricator_product_number || variant.client_product_number || null;

        if (!clientProductNumber) {
            return null;
        }

        const mahOrg = variant.mah || variant.din_npn_owner;
        const mahOrgName = mahOrg?.organization_name || 'NA';
        const mahOrganizationId = mahOrgName ? organizationMap.get(mahOrgName) || null : null;

        // Extract size from package_quantity if available, otherwise fall back to variant.size
        let sizeValue: number | null = null;
        let sizeUnit: SizeUnit | null = null;

        if (variant.package_quantity?.value && variant.package_quantity?.unit) {
            sizeValue = variant.package_quantity.value;
            sizeUnit = this.mapSizeUnitFromString(variant.package_quantity.unit);
        }

        const activeIngredientValues: string[] = [];
        const dosageStrengthValues: string[] = [];
        if (variant.active_ingredients && Array.isArray(variant.active_ingredients)) {
            for (const item of variant.active_ingredients) {
                if (item?.active_ingredient) {
                    activeIngredientValues.push(String(item.active_ingredient).trim());
                }
                if (item?.dosage_strength) {
                    dosageStrengthValues.push(String(item.dosage_strength).trim());
                }
            }
        }
        const activeIngredientsCsv = activeIngredientValues.filter(Boolean).join(', ') || null;
        const dosageStrengthCsv = dosageStrengthValues.filter(Boolean).join(', ') || null;

        const batchSizesCsv =
            variant.batch_sizes && Array.isArray(variant.batch_sizes)
                ? variant.batch_sizes
                    .map((x: any) => String(x).trim())
                    .filter(Boolean)
                    .join(', ') || null
                : null;

        const commentsParts: string[] = [];
        if (variant.comments) commentsParts.push(String(variant.comments).trim());
        if (variant.notes) commentsParts.push(String(variant.notes).trim());
        const generalComments = commentsParts.filter(Boolean).join('\n') || null;

        const productItemCode = variant.product_item_code || null;
        const mraStatus = variant.mra_status || null;
        const picsStatus = variant.pics_status || null;

        const uicDescription = variant.unique_identifier_certificate?.description || null;
        const uicExpiry = this.parseDate(variant.unique_identifier_certificate?.expiry_date) || null;

        const qcGvpResponsibleForPv =
            typeof variant.qc_gvp_responsible_for_pv === 'boolean' ? variant.qc_gvp_responsible_for_pv : null;
        const qcRegulatoryResponsibleForProductLifecycle =
            typeof variant.qc_regulatory_responsible_for_product_lifecycle === 'boolean'
                ? variant.qc_regulatory_responsible_for_product_lifecycle
                : null;

        const existing = await manager.query(
            `SELECT id FROM products WHERE client_product_number = $1 AND deleted_at IS NULL LIMIT 1`,
            [clientProductNumber],
        );

        let productId: string;
        if (existing && existing.length > 0) {
            productId = existing[0].id;
            await manager.query(
                `UPDATE products SET
                    alternate_name = $2,
                    client_product_number = $3,
                    product_item_code = $4,
                    mra_status = $5,
                    pics_status = $6,
                    size = $7,
                    size_unit = $8,
                    dosage_form = $9,
                    din = $10,
                    npn = $11,
                    active_ingredients = $12,
                    dosage_strength = $13,
                    shelf_life_months = $14,
                    schedule = $15,
                    labelled_storage_conditions = $16,
                    upc_gtin = $17,
                    mah_organization_id = $18,
                    batch_sizes = $19,
                    general_comments = $20,
                    uic_description = $21,
                    uic_expiry = $22,
                    qc_gvp_responsible_for_pv = $23,
                    qc_regulatory_responsible_for_product_lifecycle = $24,
                    product_name = $25,
                    updated_at = NOW()
                WHERE id = $1 AND deleted_at IS NULL`,
                [
                    productId,
                    alternateName || null,
                    clientProductNumber,
                    productItemCode,
                    mraStatus,
                    picsStatus,
                    sizeValue,
                    sizeUnit,
                    this.getDosageFormEnum(variant.dosage_form || ''),
                    variant.din || null,
                    variant.npn || null,
                    activeIngredientsCsv,
                    dosageStrengthCsv,
                    variant.shelf_life_months || null,
                    this.getScheduleEnum(variant.schedule || 'NA'),
                    variant.labelled_storage_conditions || variant.storage_conditions || null,
                    variant.upc_number || variant.upc_gtin || null,
                    mahOrganizationId,
                    batchSizesCsv,
                    generalComments,
                    uicDescription,
                    uicExpiry,
                    qcGvpResponsibleForPv,
                    qcRegulatoryResponsibleForProductLifecycle,
                    productBrandName,
                ],
            );
            this.logger.log(`Updated existing product ${productId}: ${productBrandName}`);
        } else {
            const result = await manager.query(
                `INSERT INTO products (
                    product_name, alternate_name, client_product_number, product_item_code, mra_status, pics_status,
                    size, size_unit, dosage_form, din, npn, active_ingredients, dosage_strength, shelf_life_months, schedule,
                    labelled_storage_conditions, upc_gtin, mah_organization_id, batch_sizes, general_comments,
                    uic_description, uic_expiry, qc_gvp_responsible_for_pv, qc_regulatory_responsible_for_product_lifecycle
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
                RETURNING id`,
                [
                    productBrandName,
                    alternateName || null,
                    clientProductNumber,
                    productItemCode,
                    mraStatus,
                    picsStatus,
                    sizeValue,
                    sizeUnit,
                    this.getDosageFormEnum(variant.dosage_form || ''),
                    variant.din || null,
                    variant.npn || null,
                    activeIngredientsCsv,
                    dosageStrengthCsv,
                    variant.shelf_life_months || null,
                    this.getScheduleEnum(variant.schedule || 'NA'),
                    variant.labelled_storage_conditions || variant.storage_conditions || null,
                    variant.upc_number || variant.upc_gtin || null,
                    mahOrganizationId,
                    batchSizesCsv,
                    generalComments,
                    uicDescription,
                    uicExpiry,
                    qcGvpResponsibleForPv,
                    qcRegulatoryResponsibleForProductLifecycle,
                ],
            );
            productId = result[0].id;
            this.logger.log(`Created new product ${productId}: ${productBrandName}`);
        }

        return productId;
    }

    private async processPreservatives(preservatives: any[], productId: string, manager: any): Promise<void> {
        const seen = new Set<string>();

        for (const preservative of preservatives) {
            if (!preservative) continue;
            const name = preservative.name ? String(preservative.name).trim() : '';
            if (!name) continue;
            const concentrationRaw = preservative.concentration ?? preservative.preservative_concentration;
            const concentration = concentrationRaw ? String(concentrationRaw).trim() : null;

            const key = `${name.toLowerCase()}::${concentration ?? ''}`;
            if (seen.has(key)) continue;
            seen.add(key);

            const existing = await manager.query(
                `SELECT id FROM product_preservatives
                 WHERE product_id = $1
                 AND LOWER(name) = LOWER($2)
                 AND (concentration = $3 OR (concentration IS NULL AND $3 IS NULL))
                 LIMIT 1`,
                [productId, name, concentration],
            );

            if (existing && existing.length > 0) {
                await manager.query(
                    `UPDATE product_preservatives
                     SET deleted_at = NULL,
                         updated_at = NOW()
                     WHERE id = $1`,
                    [existing[0].id],
                );
            } else {
                await manager.query(
                    `INSERT INTO product_preservatives (
                        product_id, name, concentration
                    ) VALUES ($1, $2, $3)`,
                    [productId, name, concentration],
                );
            }
        }
    }

    /**
     * Helper: Process product-organization roles
     */
    private async processProductOrganizationRoles(
        variant: any,
        productId: string,
        organizationMap: Map<string, string>,
        manager: any,
    ): Promise<void> {
        for (const mapping of ProductService.ORG_FIELD_MAPPINGS) {
            const fieldValue = variant[mapping.field];
            if (!fieldValue) continue;

            if (Array.isArray(fieldValue)) {
                for (let i = 0; i < fieldValue.length; i++) {
                    const entry = fieldValue[i];
                    if (!entry) continue;

                    const org = entry.organization ? entry.organization : entry;
                    const orgName = org?.organization_name || (typeof entry === 'string' ? entry : null);
                    if (!orgName) continue;

                    const orgId = organizationMap.get(orgName);
                    if (!orgId) continue;

                    const isPrimary = !!mapping.isPrimaryDefault && i === 0;
                    const notes = entry.task_descriptor || null;
                    await this.upsertProductOrganizationRole(manager, productId, orgId, mapping.type, isPrimary, notes);
                }
            } else if (fieldValue.organization_name) {
                const orgId = organizationMap.get(fieldValue.organization_name);
                if (orgId) {
                    await this.upsertProductOrganizationRole(
                        manager,
                        productId,
                        orgId,
                        mapping.type,
                        mapping.isPrimaryDefault || false,
                        null,
                    );
                }
            } else if (typeof fieldValue === 'string') {
                const orgId = organizationMap.get(fieldValue);
                if (orgId) {
                    await this.upsertProductOrganizationRole(
                        manager,
                        productId,
                        orgId,
                        mapping.type,
                        mapping.isPrimaryDefault || false,
                        null,
                    );
                }
            }
        }
    }

    /**
     * Helper: Upsert product_organization_roles by (product_id, organization_id, role_type)
     */
    private async upsertProductOrganizationRole(
        manager: any,
        productId: string,
        organizationId: string,
        roleType: any,
        isPrimary: boolean,
        notes: string | null,
    ): Promise<void> {
        const existing = await manager.query(
            `SELECT id, is_primary_for_role, notes FROM product_organization_roles
             WHERE product_id = $1 AND organization_id = $2 AND role_type = $3 AND deleted_at IS NULL
             LIMIT 1`,
            [productId, organizationId, roleType],
        );

        if (existing && existing.length > 0) {
            const current = existing[0];
            const nextPrimary = current.is_primary_for_role || isPrimary;
            let nextNotes: string | null = current.notes || null;
            if (notes && (!nextNotes || !nextNotes.toLowerCase().includes(notes.toLowerCase()))) {
                nextNotes = nextNotes ? `${nextNotes}; ${notes}` : notes;
            }
            await manager.query(
                `UPDATE product_organization_roles
                 SET is_primary_for_role = $1, notes = $2, updated_at = NOW()
                 WHERE id = $3`,
                [nextPrimary, nextNotes, current.id],
            );
            return;
        }

        await manager.query(
            `INSERT INTO product_organization_roles
             (product_id, organization_id, role_type, is_primary_for_role, notes)
             VALUES ($1, $2, $3, $4, $5)`,
            [productId, organizationId, roleType, isPrimary, notes || null],
        );
    }

    /**
     * Helper: Process packaging components
     */
    private async processPackagingComponents(components: any[], productId: string, manager: any): Promise<void> {
        for (const component of components) {
            if (!component.component_type || (!component.item_code_and_revision && !component.item_code)) {
                continue;
            }

            // Parse item_code_and_revision to extract component_number_code and revision
            // Format: "10180-02, 65519801" or "EMCA004501, 0306"
            const legacyValue = component.item_code_and_revision || '';
            const parts = legacyValue ? legacyValue.split(',').map((p: string) => p.trim()) : [];
            const componentNumberCode = component.item_code || parts[0] || legacyValue;
            const revision = component.revision || parts[1] || null;

            let revisionDate: string | null = null;
            if (component.review_date) {
                try {
                    const parsedDate = new Date(component.review_date);
                    if (!isNaN(parsedDate.getTime())) {
                        revisionDate = parsedDate.toISOString().split('T')[0]; // Format as YYYY-MM-DD
                    }
                } catch (error) {
                    this.logger.warn(`Failed to parse review_date: ${component.review_date}`);
                }
            }

            const existing = await manager.query(
                `SELECT id FROM packaging_components
                 WHERE product_id = $1
                 AND component_type = $2
                 AND component_number_code = $3
                 AND deleted_at IS NULL
                 LIMIT 1`,
                [productId, component.component_type, componentNumberCode],
            );

            if (existing && existing.length > 0) {
                await manager.query(
                    `UPDATE packaging_components
                     SET revision = $1, revision_date = $2, updated_at = NOW()
                     WHERE id = $3`,
                    [revision, revisionDate, existing[0].id],
                );
                this.logger.log(`Updated packaging component ${existing[0].id} for product ${productId}`);
            } else {
                await manager.query(
                    `INSERT INTO packaging_components
                     (product_id, component_type, component_number_code, revision, revision_date, is_current_version)
                     VALUES ($1, $2, $3, $4, $5, true)`,
                    [productId, component.component_type, componentNumberCode, revision, revisionDate],
                );
                this.logger.log(`Created packaging component for product ${productId}: ${component.component_type}`);
            }
        }
    }

    /**
     * Helper: Process specifications
     */
    private async processSpecifications(specData: any, productId: string, variant: any, manager: any): Promise<void> {
        const finishedSpecNumberRaw =
            variant.finished_product_specification_number || variant.finished_product_specification?.number;
        const finishedSpecRevisionRaw =
            variant.finished_product_specification_revision || variant.finished_product_specification?.revision;

        if (finishedSpecNumberRaw || finishedSpecRevisionRaw) {
            const specType = 'Finished Product Specification';
            const normalized = this.normalizeDocNumberAndRevision(finishedSpecNumberRaw, finishedSpecRevisionRaw);
            const docNumber = normalized.documentNumber || 'NA';
            const revision = normalized.revision;
            const effectiveDate = this.parseDate(variant.master_packaging_effective_date || variant.effective_date);

            const existing = await manager.query(
                `SELECT id FROM specifications
                 WHERE product_id = $1
                 AND specification_type = $2
                 AND (document_number = $3 OR (document_number IS NULL AND $3 IS NULL))
                 AND (revision = $4 OR (revision IS NULL AND $4 IS NULL))
                 AND deleted_at IS NULL
                 LIMIT 1`,
                [productId, specType, docNumber, revision],
            );

            if (existing && existing.length > 0) {
                await manager.query(
                    `UPDATE specifications SET
                        effective_date = COALESCE($1, effective_date),
                        description = COALESCE($2, description),
                        is_master = $3,
                        is_current_version = $4,
                        updated_at = NOW()
                     WHERE id = $5`,
                    [
                        effectiveDate || null,
                        specData.cpid_control_number ? `CPID: ${specData.cpid_control_number}` : null,
                        true,
                        true,
                        existing[0].id,
                    ],
                );
                this.logger.log(`Updated specification for product ${productId}: ${specType}`);
            } else {
                await manager.query(
                    `INSERT INTO specifications (
                        product_id, specification_type, document_number, revision, effective_date,
                        description, is_master, is_current_version
                    )
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                    [
                        productId,
                        specType,
                        docNumber,
                        revision,
                        effectiveDate || null,
                        specData.cpid_control_number ? `CPID: ${specData.cpid_control_number}` : null,
                        true,
                        true,
                    ],
                );
                this.logger.log(`Created specification for product ${productId}: ${specType}`);
            }
        }

        if (specData.document_number) {
            const specType = 'Test Method Specification';
            const docNumber = specData.document_number || 'NA';

            const existing = await manager.query(
                `SELECT id FROM specifications
                 WHERE product_id = $1
                 AND specification_type = $2
                 AND (document_number = $3 OR (document_number IS NULL AND $3 IS NULL))
                 AND deleted_at IS NULL
                 LIMIT 1`,
                [productId, specType, docNumber],
            );

            if (existing && existing.length > 0) {
                await manager.query(
                    `UPDATE specifications SET
                        effective_date = COALESCE($1, effective_date),
                        description = COALESCE($2, description),
                        is_master = $3,
                        is_current_version = $4,
                        updated_at = NOW()
                     WHERE id = $5`,
                    [
                        variant.effective_date ? this.parseDate(variant.effective_date) : null,
                        specData.cpid_control_number ? `CPID: ${specData.cpid_control_number}` : null,
                        true,
                        true,
                        existing[0].id,
                    ],
                );
                this.logger.log(`Updated specification for product ${productId}: ${specType}`);
            } else {
                await manager.query(
                    `INSERT INTO specifications (
                        product_id, specification_type, document_number, effective_date,
                        description, is_master, is_current_version
                    )
                    VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                    [
                        productId,
                        specType,
                        docNumber,
                        variant.effective_date ? this.parseDate(variant.effective_date) : null,
                        specData.cpid_control_number ? `CPID: ${specData.cpid_control_number}` : null,
                        true,
                        true,
                    ],
                );
                this.logger.log(`Created specification for product ${productId}: ${specType}`);
            }
        }

        if (variant.confirmatory_testing_revision) {
            const specType = 'Confirmatory Finished Product Specification';
            const normalized = this.normalizeDocNumberAndRevision(
                variant.finished_product_specification_number,
                variant.confirmatory_testing_revision,
            );
            const docNumber = normalized.documentNumber || 'NA';
            const revision = normalized.revision;
            const effectiveDate = this.parseDate(variant.master_packaging_effective_date || variant.effective_date);

            const existing = await manager.query(
                `SELECT id FROM specifications
                 WHERE product_id = $1
                 AND specification_type = $2
                 AND (document_number = $3 OR (document_number IS NULL AND $3 IS NULL))
                 AND (revision = $4 OR (revision IS NULL AND $4 IS NULL))
                 AND deleted_at IS NULL
                 LIMIT 1`,
                [productId, specType, docNumber, revision],
            );

            if (existing && existing.length > 0) {
                await manager.query(
                    `UPDATE specifications SET
                        effective_date = COALESCE($1, effective_date),
                        description = COALESCE($2, description),
                        is_master = $3,
                        is_current_version = $4,
                        updated_at = NOW()
                     WHERE id = $5`,
                    [effectiveDate || null, 'Confirmatory specification', false, true, existing[0].id],
                );
                this.logger.log(`Updated specification for product ${productId}: ${specType}`);
            } else {
                await manager.query(
                    `INSERT INTO specifications (
                        product_id, specification_type, document_number, revision, effective_date,
                        description, is_master, is_current_version
                    )
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                    [
                        productId,
                        specType,
                        docNumber,
                        revision,
                        effectiveDate || null,
                        'Confirmatory specification',
                        false,
                        true,
                    ],
                );
                this.logger.log(`Created specification for product ${productId}: ${specType}`);
            }
        }

        if (
            variant.master_manufacturing_documents &&
            Array.isArray(variant.master_manufacturing_documents) &&
            variant.master_manufacturing_documents.length > 0
        ) {
            const specType = 'Master Manufacturing Document';
            for (const doc of variant.master_manufacturing_documents) {
                if (!doc?.number) continue;
                const docNumber = String(doc.number).trim() || 'NA';
                const revision = doc.revision ? String(doc.revision).trim() : null;
                const effectiveDate = this.parseDate(doc.effective_date) || this.parseDate(variant.effective_date);
                const description = specType;

                const existing = await manager.query(
                    `SELECT id FROM specifications
                     WHERE product_id = $1
                     AND specification_type = $2
                     AND (document_number = $3 OR (document_number IS NULL AND $3 IS NULL))
                     AND (revision = $4 OR (revision IS NULL AND $4 IS NULL))
                     AND deleted_at IS NULL
                     LIMIT 1`,
                    [productId, specType, docNumber, revision],
                );

                if (existing && existing.length > 0) {
                    await manager.query(
                        `UPDATE specifications SET
                            effective_date = COALESCE($1, effective_date),
                            description = COALESCE($2, description),
                            is_master = $3,
                            is_current_version = $4,
                            updated_at = NOW()
                         WHERE id = $5`,
                        [effectiveDate || null, description, true, true, existing[0].id],
                    );
                    this.logger.log(`Updated specification for product ${productId}: ${specType}`);
                } else {
                    await manager.query(
                        `INSERT INTO specifications (
                            product_id, specification_type, document_number, revision, effective_date,
                            description, is_master, is_current_version
                        )
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                        [productId, specType, docNumber, revision, effectiveDate || null, description, true, true],
                    );
                    this.logger.log(`Created specification for product ${productId}: ${specType}`);
                }
            }
        }
    }

    private normalizeDocNumberAndRevision(
        documentNumberRaw: string | null | undefined,
        revisionRaw: string | null | undefined,
    ): { documentNumber: string | null; revision: string | null } {
        const documentNumber =
            typeof documentNumberRaw === 'string' && documentNumberRaw.trim()
                ? this.extractLikelyDocumentNumber(documentNumberRaw)
                : null;
        const revision =
            typeof revisionRaw === 'string' && revisionRaw.trim() ? this.extractLikelyRevision(revisionRaw) : null;
        return { documentNumber, revision };
    }

    private extractLikelyDocumentNumber(value: string): string {
        const normalized = value.trim();
        const firstSegment = normalized.split(';')[0]?.trim() || normalized;
        const withoutLabel = firstSegment.includes(':')
            ? firstSegment.split(':').slice(1).join(':').trim()
            : firstSegment;
        const m = withoutLabel.match(/[A-Za-z0-9\-_/]+/);
        return (m?.[0] || withoutLabel || normalized).trim();
    }

    private extractLikelyRevision(value: string): string {
        const normalized = value.trim();
        const firstSegment = normalized.split(';')[0]?.trim() || normalized;
        const withoutLabel = firstSegment.includes(':')
            ? firstSegment.split(':').slice(1).join(':').trim()
            : firstSegment;
        const verMatch = withoutLabel.match(/\b(?:ver\.?|rev\.?)\s*([A-Za-z0-9._\-/ ]+)/i);
        if (verMatch?.[1]) {
            return verMatch[1].trim();
        }
        return withoutLabel.trim();
    }

    /**
     * Helper: Process testing requirements from test methods
     */
    private async processTestingRequirements(
        tests: any[],
        productId: string,
        organizationMap: Map<string, string>,
        manager: any,
    ): Promise<void> {
        for (const test of tests) {
            const rawTestMethod = test.test_method_name || test.test_name || test.testType;
            if (!rawTestMethod) {
                continue;
            }

            let testMethod: string = String(rawTestMethod).trim();
            let testDescription: string | null =
                typeof test.test_method_description === 'string' && test.test_method_description.trim()
                    ? test.test_method_description.trim()
                    : null;

            // If description is missing, try to infer it from the method name (e.g., "WSM#4 Appearance")
            if (!testDescription && testMethod.includes(' ')) {
                const [firstToken, ...rest] = testMethod.split(' ');
                const restText = rest.join(' ').trim();
                // Only split when the first token looks like a method identifier (contains digit/#)
                if (firstToken && restText && /[0-9#]/.test(firstToken)) {
                    testMethod = firstToken.trim();
                    testDescription = restText;
                }
            }

            let testSpecifications: string | null = null;
            const rawSpecs =
                test.test_specifications ||
                test.test_specification ||
                test.specifications ||
                test.specification ||
                null;
            if (typeof rawSpecs === 'string') {
                testSpecifications = rawSpecs.trim() || null;
            } else if (rawSpecs && typeof rawSpecs === 'object') {
                try {
                    testSpecifications = JSON.stringify(rawSpecs);
                } catch {
                    testSpecifications = null;
                }
            }

            const testRevision = test.test_revision || test.test_method_revision_number || null;
            const testValidation = test.test_validation || test.test_method_validation || null;

            const approvalDateRaw =
                test.test_validation_approval_date ||
                test.validation_approved_date ||
                test.validationApprovalDate ||
                null;
            let testValidationApprovalDate: Date | null = null;
            if (approvalDateRaw instanceof Date) {
                testValidationApprovalDate = isNaN(approvalDateRaw.getTime()) ? null : approvalDateRaw;
            } else if (typeof approvalDateRaw === 'string') {
                testValidationApprovalDate = this.parseDate(approvalDateRaw);
            }

            let testerOrgId: string | null = null;
            if (test.tester_details) {
                for (const [orgName, orgId] of organizationMap.entries()) {
                    if (test.tester_details.toLowerCase().includes(orgName.toLowerCase())) {
                        testerOrgId = orgId;
                        break;
                    }
                }
            }

            const comments =
                test.method || test.assigned_number
                    ? `Method: ${test.method || ''}${test.assigned_number ? ` (Assigned #: ${test.assigned_number})` : ''}${test.tester_details ? ` | Tester: ${test.tester_details}` : ''}`
                    : null;

            const existing = await manager.query(
                `SELECT id FROM product_testing_requirements
                 WHERE product_id = $1
                 AND test_method = $2
                 AND (COALESCE(test_description, '') = COALESCE($3, ''))
                 AND (COALESCE(test_specifications, '') = COALESCE($4, ''))
                 AND deleted_at IS NULL
                 LIMIT 1`,
                [productId, testMethod, testDescription, testSpecifications],
            );

            if (existing && existing.length > 0) {
                await manager.query(
                    `UPDATE product_testing_requirements
                     SET is_required = $1,
                         testing_organization_id = COALESCE($2, testing_organization_id),
                         test_revision = COALESCE($3, test_revision),
                         test_validation = COALESCE($4, test_validation),
                         test_validation_approval_date = COALESCE($5, test_validation_approval_date),
                         test_description = COALESCE($6, test_description),
                         test_specifications = COALESCE($7, test_specifications),
                         comments = COALESCE($8, comments),
                         updated_at = NOW()
                     WHERE id = $9`,
                    [
                        true,
                        testerOrgId,
                        testRevision,
                        testValidation,
                        testValidationApprovalDate,
                        testDescription,
                        testSpecifications,
                        comments,
                        existing[0].id,
                    ],
                );
                this.logger.log(`Updated testing requirement for product ${productId}: ${testMethod}`);
            } else {
                await manager.query(
                    `INSERT INTO product_testing_requirements (
                        product_id, test_method, test_description, test_specifications,
                        is_required, testing_organization_id, comments,
                        test_revision, test_validation, test_validation_approval_date
                    )
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                    [
                        productId,
                        testMethod,
                        testDescription,
                        testSpecifications,
                        true, // is_required
                        testerOrgId,
                        comments,
                        testRevision,
                        testValidation,
                        testValidationApprovalDate,
                    ],
                );
                this.logger.log(`Created testing requirement for product ${productId}: ${testMethod}`);
            }
        }
    }
    getDosageFormEnum(rawDosageString: string) {
        if (!rawDosageString || typeof rawDosageString !== 'string') {
            return 'OTHER';
        }

        const s = rawDosageString.toLowerCase();

        const mapping = new Map([
            ['CAPLETS', ['caplet']],
            ['CAPSULE', ['capsule']],
            ['TABLET', ['tablet']],
            ['PILL', ['pill']],
            ['SOLUTION', ['solution']],
            ['SUSPENSION', ['suspension']],
            ['INJECTION', ['injection', 'iv', 'infusion', 'syringe']],
            ['INHALER', ['inhaler', 'inhalation']],
            ['SUPPOSITORY', ['suppository']],
            ['OINTMENT', ['ointment']],
            ['CREAM', ['cream']],
            ['LOTION', ['lotion']],
            ['GEL', ['gel']],
            ['SPRAY', ['spray']],
            ['DROPS', ['drops', 'drop']],
            ['PATCH', ['patch', 'transdermal']],
            ['POWDER', ['powder', 'lyophilized']],
            ['LIQUID', ['liquid']], // General fallback
        ]);

        for (const [enumValue, keywords] of mapping.entries()) {
            for (const keyword of keywords) {
                if (s.includes(keyword)) {
                    return enumValue;
                }
            }
        }

        return 'OTHER';
    }
    getScheduleEnum(rawScheduleString) {
        if (!rawScheduleString || typeof rawScheduleString !== 'string') {
            return 'OTHER';
        }

        const s = rawScheduleString.toLowerCase();

        const mapping = new Map([
            ['NARCOTIC', ['narcotic']],
            ['SCHEDULE_I', ['schedule i', 'schedule 1', 'sch i', 'sch 1']],
            ['SCHEDULE_II', ['schedule ii', 'schedule 2', 'sch ii', 'sch 2']],
            ['SCHEDULE_III', ['schedule iii', 'schedule 3', 'sch iii', 'sch 3']],
            ['SCHEDULE_IV', ['schedule iv', 'schedule 4', 'sch iv', 'sch 4']],
            ['SCHEDULE_V', ['schedule v', 'schedule 5', 'sch v', 'sch 5']],

            ['CONTROLLED', ['controlled']],
            ['PRESCRIPTION', ['prescription', 'pr', 'rx']],
            ['OTC', ['otc', 'over-the-counter']],

            ['NA', ['n/a', 'na', 'not applicable']],
        ]);

        for (const [enumValue, keywords] of mapping.entries()) {
            for (const keyword of keywords) {
                if (s.includes(keyword)) {
                    return enumValue;
                }
            }
        }

        return 'OTHER';
    }

    private mapSizeUnitFromString(rawUnit: string | null | undefined): SizeUnit | null {
        if (!rawUnit || typeof rawUnit !== 'string') {
            return null;
        }

        const unitLower = rawUnit.toLowerCase().trim();

        if (unitLower.includes('ml') || unitLower.includes('milliliter')) {
            return SizeUnit.ML;
        }
        if (unitLower === 'gal' || unitLower === 'gl' || unitLower.includes('gallon')) {
            return SizeUnit.GAL;
        }
        if ((unitLower.includes('l') || unitLower.includes('liter')) && !unitLower.includes('ml')) {
            return SizeUnit.L;
        }
        if (unitLower.includes('kg') || unitLower.includes('kilogram')) {
            return SizeUnit.KG;
        }
        if (unitLower.includes('mg') || unitLower.includes('milligram')) {
            return SizeUnit.MG;
        }
        if (
            (unitLower.includes('g') || unitLower.includes('gram')) &&
            !unitLower.includes('kg') &&
            !unitLower.includes('mg')
        ) {
            return SizeUnit.G;
        }

        if (unitLower === 'ct' || unitLower.includes('count')) {
            return SizeUnit.CT;
        }
        if (unitLower.includes('unit')) {
            return SizeUnit.UNITS;
        }
        if (unitLower.includes('piece')) {
            return SizeUnit.PIECES;
        }

        if (unitLower.includes('tablet')) {
            return SizeUnit.TABLETS;
        }
        if (unitLower.includes('capsule')) {
            return SizeUnit.CAPSULES;
        }
        if (unitLower.includes('bottle')) {
            return SizeUnit.BOTTLES;
        }
        if (unitLower.includes('vial')) {
            return SizeUnit.VIALS;
        }
        if (unitLower.includes('ampoule')) {
            return SizeUnit.AMPOULES;
        }
        if (unitLower.includes('sachet')) {
            return SizeUnit.SACHETS;
        }
        if (unitLower.includes('tube')) {
            return SizeUnit.TUBES;
        }
        if (unitLower.includes('carton') || unitLower.includes('box')) {
            return SizeUnit.BOXES;
        }
        if (unitLower.includes('pack')) {
            return SizeUnit.PACKS;
        }

        return SizeUnit.OTHER;
    }

    /**
     * Helper: Parse date string to Date object
     */
    private parseDate(dateString: string | null | undefined): Date | null {
        if (!dateString || typeof dateString !== 'string') {
            return null;
        }

        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) {
                return null;
            }
            return date;
        } catch {
            return null;
        }
    }

    /**
     * Helper: Associate products with client information record
     * Finds the client_information_record for the given organization and links products
     */
    private async associateProductsWithClientRecord(
        clientOrganizationId: string,
        productIds: string[],
        manager: any,
    ): Promise<void> {
        this.logger.log(
            `Associating ${productIds.length} products with client organization ID: ${clientOrganizationId}`,
        );

        // Find the client_information_record(s) associated with this organization
        const clientRecordResults = await manager.query(
            `SELECT DISTINCT cir.id
             FROM client_information_records cir
             INNER JOIN client_information_record_organizations ciro
                 ON cir.id = ciro.client_information_record_id
             WHERE ciro.organization_id = $1
             AND cir.deleted_at IS NULL
             ORDER BY cir.created_at DESC`,
            [clientOrganizationId],
        );

        if (!clientRecordResults || clientRecordResults.length === 0) {
            this.logger.warn(`No client_information_record found for organization ID: ${clientOrganizationId}`);
            return;
        }

        // Use the most recent client information record
        const clientRecordId = clientRecordResults[0].id;
        this.logger.log(`Found client_information_record ID: ${clientRecordId}`);

        // For each product, check if it's already associated, if not add it
        for (const productId of productIds) {
            const existingLink = await manager.query(
                `SELECT 1
                 FROM client_information_record_products
                 WHERE client_information_record_id = $1
                 AND product_id = $2
                 LIMIT 1`,
                [clientRecordId, productId],
            );

            if (!existingLink || existingLink.length === 0) {
                await manager.query(
                    `INSERT INTO client_information_record_products
                     (client_information_record_id, product_id)
                     VALUES ($1, $2)`,
                    [clientRecordId, productId],
                );
                this.logger.log(`Associated product ${productId} with client_information_record ${clientRecordId}`);
            } else {
                this.logger.log(
                    `Product ${productId} already associated with client_information_record ${clientRecordId}`,
                );
            }
        }
    }

    /**
     * Get all TESTER organizations associated with a specific product
     *
     * @param productId - The product ID
     * @returns Promise containing array of TESTER organizations
     * @throws {NotFoundException} When product is not found
     */
    async getTesterOrganizationsForProduct(productId: string): Promise<any[]> {
        // First verify the product exists
        const product = await this.findOne(productId);
        if (!product) {
            throw new NotFoundException(`Product with ID ${productId} not found`);
        }

        // Get all organization roles for this product with TESTER type
        const testerRoles = await this.productOrganizationRoleRepository.find({
            where: {
                productId,
                roleType: OrganizationType.TESTER,
            },
            relations: ['organization'],
        });

        // Map to return organization details
        return testerRoles.map((role) => ({
            id: role.organization.id,
            organizationName: role.organization.organizationName,
            address: role.organization.address,
            country: role.organization.country,
        }));
    }

    private isProductNameMatch(extractedName: unknown, targetName: string | null | undefined): boolean {
        if (typeof extractedName !== 'string' || !extractedName.trim() || !targetName || !targetName.trim()) {
            return false;
        }

        const normalizedExtracted = normalizeString(extractedName);
        const normalizedTarget = normalizeString(targetName);

        if (!normalizedExtracted || !normalizedTarget) {
            return false;
        }

        if (normalizedExtracted === normalizedTarget) {
            return true;
        }

        const similarity = calculateSimilarity(normalizedExtracted, normalizedTarget);
        return similarity >= ProductService.PRODUCT_NAME_SIMILARITY_THRESHOLD;
    }
}

import { Injectable, NotFoundException, ConflictException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { CreateApprovedCarrierRequestDto, PaginationQueryDto, UpdateApprovedCarrierRequestDto } from '@qc/shared/dto/backend';
import { ProductRepository, MpdDocumentsRepository, FinishedProductSpecificationDocumentsRepository } from '../repositories';
import {
    ProductEntity,
    ProductOrganizationRoleEntity,
    ProductTestingRequirementsEntity,
    ProductSampleRequirementsEntity,
    ProductPreservativeEntity,
    ProductProcessValidationEntity,
    SpecificationsEntity,
    PackagingComponentsEntity,
    BatchRecordsEntity,
    DeviationsEntity,
    ChangeControlFormsEntity,
} from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { OrganizationService } from '@qc/modules/organizations';
import { S3Service } from '@qc/modules/common/services';
import { MLPipelineService } from '@qc/modules/shipments/services/ml-pipeline.service';
import { ApprovedCarrierDocumentsRepository } from '@qc/modules/client-information-records/repositories';
import { EntityType, OrganizationType, TESTER_ORGANIZATION_TYPES, SizeUnit, UserRole } from '@qc/shared/enums';
import { OrganizationEntity } from '@qc/modules/organizations/entities';
import { ContactEntity, EntityContactEntity } from '@qc/modules/contacts/entities';
import { ProductVersioningService } from './product-versioning.service';
import { ConfigService } from '@nestjs/config';
import { SFNClient, StopExecutionCommand } from '@aws-sdk/client-sfn';
import { calculateSimilarity, normalizeString } from '@qc/modules/shipments/utils/fuzzy-matching.util';
import { NotificationService } from '@qc/modules/notifications/services';
import { NotificationType, NotificationCategory, NotificationPriority } from '@qc/modules/notifications/enums';

@Injectable()
export class ProductService {
    private readonly logger = new Logger(ProductService.name);
    private static readonly PRODUCT_NAME_SIMILARITY_THRESHOLD = 0.75;

    private static readonly ORG_FIELD_MAPPINGS: Array<{
        field: string;
        type: OrganizationType;
        isPrimaryDefault?: boolean;
    }> = [
            { field: 'api_sites', type: OrganizationType.API_SUPPLIER },
            { field: 'fabricators', type: OrganizationType.FABRICATOR_MANUFACTURER },
            { field: 'primary_packagers', type: OrganizationType.PRIMARY_PACKAGER, isPrimaryDefault: true },
            { field: 'secondary_packagers', type: OrganizationType.SECONDARY_PACKAGER },
            { field: 'labellers', type: OrganizationType.PRIMARY_LABELER },
            { field: 'finished_product_testers', type: OrganizationType.TESTER_RELEASE, isPrimaryDefault: true },
            { field: 'identity_testers', type: OrganizationType.TESTER_ID },
            { field: 'microbial_testers', type: OrganizationType.TESTER_RELEASE_MICRO },
            { field: 'canadian_labs', type: OrganizationType.TESTER_FULL_TEST },
            { field: 'confirmatory_testers', type: OrganizationType.TESTER_CONFIRMATORY },
            { field: 'stability_testers', type: OrganizationType.TESTER_STABILITY },
        ];

    constructor(
        private readonly productRepository: ProductRepository,
        private readonly organizationService: OrganizationService,
        private readonly mpdDocumentsRepository: MpdDocumentsRepository,
        private readonly finishedProductSpecificationDocumentsRepository: FinishedProductSpecificationDocumentsRepository,
        private readonly approvedCarrierDocumentsRepository: ApprovedCarrierDocumentsRepository,
        private readonly s3Service: S3Service,
        private readonly mlPipelineService: MLPipelineService,
        private readonly productVersioningService: ProductVersioningService,
        private readonly configService: ConfigService,
        private readonly notificationService: NotificationService,
        @InjectRepository(ProductOrganizationRoleEntity)
        private readonly productOrganizationRoleRepository: Repository<ProductOrganizationRoleEntity>,
    ) { }

    /**
     * Normalizes a test description or test method string for comparison.
     * Removes punctuation, extra spaces, and special characters to enable
     * more forgiving matching of test requirements.
     *
     * Example:
     * - "Particulate Matter In Injections, Particles ≥ 10µm"
     * - "Particulate Matter In Injections Particles ≥ 10µm"
     * Both normalize to: "particulate matter in injections particles 10m"
     *
     * @param str The string to normalize
     * @returns Normalized string suitable for comparison
     */
    private normalizeTestString(str: string): string {
        if (!str) return '';
        return str
            .toLowerCase()
            .trim()
            // Remove common punctuation: commas, periods, semicolons, colons
            .replace(/[,;:.]/g, '')
            // Normalize special characters and symbols to basic ASCII
            .replace(/[≥≤±]/g, '')
            .replace(/µ/g, 'm')  // micro symbol to 'm'
            // Replace multiple spaces with single space
            .replace(/\s+/g, ' ')
            .trim();
    }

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
    async findAll(query: PaginationQueryDto, userId?: string, userRole?: string): Promise<PaginatedResult<ProductEntity>> {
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

        // Non-admin users only see products linked to their accessible clients
        if (userId && userRole && userRole !== UserRole.SYSTEM_ADMIN) {
            queryBuilder.andWhere(
                `product.id IN (
                    SELECT cirp.product_id
                    FROM client_information_record_products cirp
                    WHERE cirp.client_information_record_id IN (
                        SELECT uca.client_information_record_id
                        FROM user_client_access uca
                        WHERE uca.user_id = :userId
                    )
                )`,
                { userId },
            );
        }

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
     * Retrieves a single product by its name.
     *
     * @param productName - The name of the product to retrieve
     * @returns Promise containing the product entity or null if not found
     */
    async findByName(productName: string): Promise<ProductEntity | null> {
        if (!productName) {
            return null;
        }

        const product = await this.productRepository.findOne({
            where: { productName },
        });

        return product || null;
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
     * Updates an existing product in the database.
     *
     * @param id - The unique identifier of the product to update
     * @param data - Partial product data containing fields to update
     * @returns Promise resolving to the updated product
     * @throws {NotFoundException} When product with the specified ID is not found
     */
    async update(id: string, data: Partial<ProductEntity> & {
        targetVersionMajor?: number;
        targetVersionMinor?: number;
        userId?: string;
    }): Promise<ProductEntity> {
        const { targetVersionMajor, targetVersionMinor, userId, clientInformationRecordId, ...productData } = data as any;

        // If version upgrade is requested, use transaction to track changes
        if (targetVersionMajor !== undefined && targetVersionMinor !== undefined) {
            return await this.productRepository.manager.transaction(async (manager) => {
                // Load old product data (basic info only, no relations)
                const oldProduct = await manager.findOne(ProductEntity, {
                    where: { id },
                });

                if (!oldProduct) {
                    throw new NotFoundException(`Product with ID "${id}" not found`);
                }

                // Store old data for comparison (convert to snake_case for tracking)
                const oldProductData = this.convertCamelToSnakeCase({ ...oldProduct });

                // Update product with new data
                Object.assign(oldProduct, productData);
                oldProduct.versionMajor = targetVersionMajor;
                oldProduct.versionMinor = targetVersionMinor;
                await manager.save(ProductEntity, oldProduct);

                // Update client information record link if provided
                await this.setClientInformationRecordLink(id, clientInformationRecordId);

                const updatedProduct = await manager.findOne(ProductEntity, {
                    where: { id },
                });
                if (!updatedProduct) {
                    throw new NotFoundException(`Failed to update product with ID "${id}"`);
                }

                // Convert updated product to snake_case for tracking
                const updatedProductData = this.convertCamelToSnakeCase(updatedProduct);

                // Track only basic info changes (not relations)
                await this.productVersioningService.trackBasicInfoChangesOnly(
                    updatedProduct.id,
                    oldProductData,
                    updatedProductData,
                    targetVersionMajor,
                    targetVersionMinor,
                    userId || null,
                    manager,
                );

                return updatedProduct;
            });
        }

        // Simple update without version tracking
        const product = await this.findOne(id);
        Object.assign(product, productData);
        const saved = (await this.productRepository.save(product as any)) as unknown as ProductEntity;

        await this.setClientInformationRecordLink(id, clientInformationRecordId);
        return await this.findOne(saved.id);
    }

    async bulkUpdate(
        id: string,
        data: Partial<ProductEntity> & {
            targetVersionMajor?: number;
            targetVersionMinor?: number;
            userId?: string;
            organizationRoles?: any[];
            testingRequirements?: any[];
            sampleRequirements?: any[];
            specifications?: any[];
            packagingComponents?: any[];
            batchRecords?: any[];
            deviations?: any[];
            changeControlForms?: any[];
            preservatives?: any[];
            processValidations?: any[];
            approvedCarriers?: any[];
        },
    ): Promise<ProductEntity> {
        const {
            targetVersionMajor,
            targetVersionMinor,
            userId,
            comment,
            organizationRoles = [],
            testingRequirements = [],
            sampleRequirements = [],
            specifications = [],
            packagingComponents = [],
            batchRecords = [],
            deviations = [],
            changeControlForms = [],
            preservatives = [],
            processValidations = [],
            approvedCarriers = [],
            ...productData
        } = data as any;

        return await this.productRepository.manager.transaction(async (manager) => {
            const product = await manager.findOne(ProductEntity, { where: { id } });
            if (!product) {
                throw new NotFoundException(`Product with ID "${id}" not found`);
            }

            const oldProductData = await this.fetchCompleteProductData(id, manager);
            if (!oldProductData) {
                throw new NotFoundException(`Product with ID "${id}" not found`);
            }

            Object.assign(product, productData);
            if (targetVersionMajor !== undefined && targetVersionMinor !== undefined) {
                product.versionMajor = targetVersionMajor;
                product.versionMinor = targetVersionMinor;
            }
            await manager.save(ProductEntity, product);

            await this.syncProductOrganizationRoles(manager, id, organizationRoles || []);
            await this.syncTestingRequirements(manager, id, testingRequirements || []);
            await this.syncSampleRequirements(manager, id, sampleRequirements || []);
            await this.syncSpecifications(manager, id, specifications || []);
            await this.syncPackagingComponents(manager, id, packagingComponents || []);
            await this.syncBatchRecords(manager, id, batchRecords || []);
            await this.syncDeviations(manager, id, deviations || []);
            await this.syncChangeControlForms(manager, id, changeControlForms || []);
            await this.syncPreservatives(manager, id, preservatives || []);
            await this.syncProcessValidations(manager, id, processValidations || []);
            await this.syncApprovedCarriers(manager, id, approvedCarriers || []);

            const updatedProduct = await manager.findOne(ProductEntity, { where: { id } });
            if (!updatedProduct) {
                throw new NotFoundException(`Failed to update product with ID "${id}"`);
            }

            if (targetVersionMajor !== undefined && targetVersionMinor !== undefined) {
                const newProductData = await this.fetchCompleteProductData(id, manager);
                await this.productVersioningService.trackChanges(
                    id,
                    oldProductData,
                    newProductData,
                    targetVersionMajor,
                    targetVersionMinor,
                    userId || null,
                    manager,
                    comment,
                );
            }

            return updatedProduct;
        });
    }

    private async syncPreservatives(manager: any, productId: string, preservatives: any[]): Promise<void> {
        const repo = manager.getRepository(ProductPreservativeEntity);
        const existing = await repo.find({ where: { productId } });
        const incomingIds = new Set(preservatives.map((p) => p?.id).filter((id) => this.isUuid(id)));

        for (const ex of existing) {
            if (!incomingIds.has(ex.id)) {
                await repo.remove(ex);
            }
        }

        for (const p of preservatives) {
            const payload: any = {
                productId,
                name: p.name,
                concentration: p.concentration ?? null,
            };

            if (this.isUuid(p.id)) {
                const match = existing.find((ex) => ex.id === p.id);
                if (match) {
                    Object.assign(match, payload);
                    await repo.save(match);
                    continue;
                }
            }

            await repo.save(repo.create(payload));
        }
    }

    private async syncProcessValidations(manager: any, productId: string, validations: any[]): Promise<void> {
        const repo = manager.getRepository(ProductProcessValidationEntity);
        const existing = await repo.find({ where: { productId } });
        const incomingIds = new Set(validations.map((v) => v?.id).filter((id) => this.isUuid(id)));

        for (const ex of existing) {
            if (!incomingIds.has(ex.id)) {
                await repo.remove(ex);
            }
        }

        for (const v of validations) {
            const payload: any = {
                productId,
                protocolNumber: v.protocolNumber ?? null,
                reportNumber: v.reportNumber ?? null,
            };

            if (this.isUuid(v.id)) {
                const match = existing.find((ex) => ex.id === v.id);
                if (match) {
                    Object.assign(match, payload);
                    await repo.save(match);
                    continue;
                }
            }

            await repo.save(repo.create(payload));
        }
    }

    private async syncApprovedCarriers(manager: any, productId: string, carriers: any[]): Promise<void> {
        const existing: any[] = await manager.query(
            `SELECT id, warehouse_detail_id AS "warehouseDetailId", direction, transportation_provider_name AS "transportationProviderName"
             FROM shipping_process_configs
             WHERE product_id = $1`,
            [productId],
        );

        const normalizeDirection = (d: any) => {
            const up = String(d || 'OUTBOUND').toUpperCase();
            return up === 'INBOUND' ? 'INBOUND' : 'OUTBOUND';
        };

        const keyOf = (warehouseDetailId: any, direction: any, transportationProviderName: any) => {
            const wd = String(warehouseDetailId || '').trim();
            const dir = normalizeDirection(direction);
            const tp =
                transportationProviderName === null || transportationProviderName === undefined
                    ? '__NULL__'
                    : String(transportationProviderName).trim();
            return `${wd}__${dir}__${tp}`;
        };

        const incomingUuidIds = new Set(carriers.map((c) => c?.id).filter((id) => this.isUuid(id)));
        const incomingKeys = new Set(carriers.map((c) => keyOf(c?.warehouseDetailId, c?.direction, c?.transportationProviderName)));

        // Soft delete removed configs (based on id or business key)
        for (const ex of existing) {
            const exKey = keyOf(ex.warehouseDetailId, ex.direction, ex.transportationProviderName);
            if (!incomingUuidIds.has(ex.id) && !incomingKeys.has(exKey)) {
                await manager.query(
                    `UPDATE shipping_process_configs
                     SET deleted_at = NOW()
                     WHERE id = $1
                       AND product_id = $2
                       AND deleted_at IS NULL`,
                    [ex.id, productId],
                );
            }
        }

        for (const c of carriers) {
            const warehouseDetailId = c?.warehouseDetailId;
            if (!warehouseDetailId) {
                continue;
            }

            const direction = normalizeDirection(c?.direction);
            const transportationProviderName = c?.transportationProviderName ?? null;
            const tempDataLoggersUsed = c?.tempDataLoggersUsed ?? false;
            const heatedServiceRequired = c?.heatedServiceRequired ?? false;
            const loggerType = c?.loggerType ?? null;
            const notes = c?.notes ?? null;

            const payload = [
                warehouseDetailId,
                direction,
                tempDataLoggersUsed,
                heatedServiceRequired,
                transportationProviderName,
                loggerType,
                notes,
            ];

            if (this.isUuid(c?.id)) {
                const match = existing.find((ex) => ex.id === c.id);
                if (match) {
                    await manager.query(
                        `UPDATE shipping_process_configs
                         SET deleted_at = NULL,
                             warehouse_detail_id = $1,
                             direction = $2,
                             temp_data_loggers_used = $3,
                             heated_service_required = $4,
                             transportation_provider_name = $5,
                             logger_type = $6,
                             notes = $7,
                             updated_at = NOW()
                         WHERE id = $8
                           AND product_id = $9`,
                        [...payload, c.id, productId],
                    );
                    continue;
                }
            }

            const existingByKey = existing.find(
                (ex) =>
                    String(ex.warehouseDetailId) === String(warehouseDetailId) &&
                    normalizeDirection(ex.direction) === direction &&
                    (ex.transportationProviderName === null || ex.transportationProviderName === undefined
                        ? '__NULL__'
                        : String(ex.transportationProviderName)) ===
                    (transportationProviderName === null || transportationProviderName === undefined
                        ? '__NULL__'
                        : String(transportationProviderName)),
            );
            if (existingByKey?.id) {
                await manager.query(
                    `UPDATE shipping_process_configs
                     SET deleted_at = NULL,
                         warehouse_detail_id = $1,
                         direction = $2,
                         temp_data_loggers_used = $3,
                         heated_service_required = $4,
                         transportation_provider_name = $5,
                         logger_type = $6,
                         notes = $7,
                         updated_at = NOW()
                     WHERE id = $8
                       AND product_id = $9`,
                    [...payload, existingByKey.id, productId],
                );
                continue;
            }

            await manager.query(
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
                VALUES ($1, $2, $3, false, $4, $5, $6, $7, $8)`,
                [
                    warehouseDetailId,
                    productId,
                    direction,
                    tempDataLoggersUsed,
                    heatedServiceRequired,
                    transportationProviderName,
                    loggerType,
                    notes,
                ],
            );
        }
    }

    private isUuid(value: string | undefined | null): boolean {
        if (!value) return false;
        return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
    }

    private async createOrganizationFromDraft(
        manager: any,
        draft: { organization: any; contacts?: any[] },
    ): Promise<string> {
        if (!draft?.organization?.organizationName) {
            throw new BadRequestException('Invalid organization draft payload');
        }

        const orgRepo = manager.getRepository(OrganizationEntity);
        const contactRepo = manager.getRepository(ContactEntity);
        const entityContactRepo = manager.getRepository(EntityContactEntity);

        const createdOrg = await orgRepo.save(orgRepo.create({
            ...draft.organization,
        }));

        const contacts = Array.isArray(draft.contacts) ? draft.contacts : [];
        for (const c of contacts) {
            let contactId = c?.id;
            if (!this.isUuid(contactId)) {
                const createdContact = await contactRepo.save(contactRepo.create({
                    fullName: c.fullName,
                    positionTitle: c.positionTitle,
                    email: c.email,
                    phone: c.phone,
                }));
                contactId = createdContact.id;
            }

            await entityContactRepo.save(entityContactRepo.create({
                entityId: createdOrg.id,
                entityType: EntityType.ORGANIZATION,
                contactId,
                roleDescription: c.roleDescription,
                context: c.context,
            }));
        }

        return createdOrg.id;
    }

    private async ensureOrganizationForRole(manager: any, role: any): Promise<string> {
        if (this.isUuid(role?.organizationId)) {
            return role.organizationId;
        }

        const draft = role?.organizationDraft;
        if (!draft?.organization?.organizationName) {
            throw new BadRequestException('Invalid organization role: missing organizationId or organizationDraft');
        }

        return await this.createOrganizationFromDraft(manager, draft);
    }

    private async syncProductOrganizationRoles(manager: any, productId: string, roles: any[]): Promise<void> {
        const repo = manager.getRepository(ProductOrganizationRoleEntity);

        const existing = await repo.find({ where: { productId } });

        const desired = [] as Array<{
            organizationId: string;
            roleType: OrganizationType;
            isPrimaryForRole: boolean;
            notes?: string;
        }>;

        for (const r of roles) {
            const organizationId = await this.ensureOrganizationForRole(manager, r);
            desired.push({
                organizationId,
                roleType: r.roleType,
                isPrimaryForRole: !!r.isPrimaryForRole,
                notes: r.notes,
            });
        }

        const desiredKey = (r: any) => `${r.organizationId}_${r.roleType}`;
        const desiredKeys = new Set(desired.map(desiredKey));

        for (const ex of existing) {
            const key = `${ex.organizationId}_${ex.roleType}`;
            if (!desiredKeys.has(key)) {
                await repo.remove(ex);
            }
        }

        for (const r of desired) {
            const match = existing.find((ex) => ex.organizationId === r.organizationId && ex.roleType === r.roleType);
            if (match) {
                match.isPrimaryForRole = r.isPrimaryForRole;
                match.notes = r.notes as any;
                await repo.save(match);
            } else {
                await repo.save(repo.create({
                    productId,
                    organizationId: r.organizationId,
                    roleType: r.roleType,
                    isPrimaryForRole: r.isPrimaryForRole,
                    notes: r.notes,
                }));
            }
        }

        const primaryByType = desired.filter((r) => r.isPrimaryForRole);
        for (const p of primaryByType) {
            await repo
                .createQueryBuilder()
                .update(ProductOrganizationRoleEntity)
                .set({ isPrimaryForRole: false })
                .where('product_id = :productId', { productId })
                .andWhere('role_type = :roleType', { roleType: p.roleType })
                .andWhere('organization_id != :orgId', { orgId: p.organizationId })
                .execute();
        }
    }

    private toDate(value: any): Date | undefined {
        if (!value) return undefined;
        if (value instanceof Date) return value;
        const d = new Date(value);
        return isNaN(d.getTime()) ? undefined : d;
    }

    private async syncTestingRequirements(manager: any, productId: string, reqs: any[]): Promise<void> {
        const repo = manager.getRepository(ProductTestingRequirementsEntity);
        const existing = await repo.find({ where: { productId } });
        const incomingIds = new Set(reqs.map((r) => r?.id).filter((id) => this.isUuid(id)));

        for (const ex of existing) {
            if (!incomingIds.has(ex.id)) {
                await repo.remove(ex);
            }
        }

        for (const r of reqs) {

            const payload: any = {
                productId,
                testMethod: r.testMethod,
                testDescription: r.testDescription,
                testSpecifications: r.testSpecifications,
                testRevision: r.testRevision,
                testValidation: r.testValidation,
                testValidationApprovalDate: this.toDate(r.testValidationApprovalDate),
                comments: r.comments,
                isRelease: r.isRelease ?? false,
                isConfirmatory: r.isConfirmatory ?? false,
                isIdentity: r.isIdentity ?? false,
                isFull: r.isFull ?? false,
                testingOrganizationId: r.testingOrganizationId || null,
            };

            if (this.isUuid(r.id)) {
                const match = existing.find((ex) => ex.id === r.id);
                if (match) {
                    Object.assign(match, payload);
                    await repo.save(match);
                    continue;
                }
            }

            await repo.save(repo.create(payload));
        }
    }

    private async syncChangeControlForms(manager: any, productId: string, forms: any[]): Promise<void> {
        const repo = manager.getRepository(ChangeControlFormsEntity);
        const existing = await repo.find({ where: { productId } });
        const incomingIds = new Set(forms.map((f) => f?.id).filter((id) => this.isUuid(id)));

        for (const ex of existing) {
            if (!incomingIds.has(ex.id)) {
                await repo.remove(ex);
            }
        }

        for (const f of forms) {
            const payload: any = {
                productId,
                ccfNumber: f.ccfNumber,
                description: f.description,
                status: f.status,
                dateOpened: this.toDate(f.dateOpened),
                dateClosed: this.toDate(f.dateClosed),
                responsiblePersonId: f.responsiblePersonId,
            };

            if (this.isUuid(f.id)) {
                const match = existing.find((ex) => ex.id === f.id);
                if (match) {
                    Object.assign(match, payload);
                    await repo.save(match);
                    continue;
                }
            }

            await repo.save(repo.create(payload));
        }
    }

    private async syncDeviations(manager: any, productId: string, deviations: any[]): Promise<void> {
        const repo = manager.getRepository(DeviationsEntity);
        const existing = await repo.find({ where: { productId } });
        const incomingIds = new Set(deviations.map((d) => d?.id).filter((id) => this.isUuid(id)));

        for (const ex of existing) {
            if (!incomingIds.has(ex.id)) {
                await repo.remove(ex);
            }
        }

        for (const d of deviations) {
            const payload: any = {
                productId,
                deviationNumber: d.deviationNumber,
                description: d.description,
                referenceNote: d.referenceNote,
                dateOpened: this.toDate(d.dateOpened),
                dateClosed: this.toDate(d.dateClosed),
                status: d.status,
                impact: d.impact,
                resolution: d.resolution,
            };

            if (this.isUuid(d.id)) {
                const match = existing.find((ex) => ex.id === d.id);
                if (match) {
                    Object.assign(match, payload);
                    await repo.save(match);
                    continue;
                }
            }

            await repo.save(repo.create(payload));
        }
    }

    private async syncBatchRecords(manager: any, productId: string, records: any[]): Promise<void> {
        const repo = manager.getRepository(BatchRecordsEntity);
        const existing = await repo.find({ where: { productId } });
        const incomingIds = new Set(records.map((r) => r?.id).filter((id) => this.isUuid(id)));

        for (const ex of existing) {
            if (!incomingIds.has(ex.id)) {
                await repo.remove(ex);
            }
        }

        for (const r of records) {
            const payload: any = {
                productId,
                batchNumber: r.batchNumber,
                manufactureDate: this.toDate(r.manufactureDate),
                expiryDate: this.toDate(r.expiryDate),
                quantity: r.quantity,
                status: r.status,
                releasedDate: this.toDate(r.releasedDate),
                releaseNotes: r.releaseNotes,
                qcOfficerId: this.isUuid(r.qcOfficerId) ? r.qcOfficerId : undefined,
            };

            if (this.isUuid(r.id)) {
                const match = existing.find((ex) => ex.id === r.id);
                if (match) {
                    Object.assign(match, payload);
                    await repo.save(match);
                    continue;
                }
            }

            await repo.save(repo.create(payload));
        }
    }

    private async syncPackagingComponents(manager: any, productId: string, components: any[]): Promise<void> {
        const repo = manager.getRepository(PackagingComponentsEntity);
        const existing = await repo.find({ where: { productId } });
        const incomingIds = new Set(components.map((c) => c?.id).filter((id) => this.isUuid(id)));

        for (const ex of existing) {
            if (!incomingIds.has(ex.id)) {
                await repo.remove(ex);
            }
        }

        for (const c of components) {
            const payload: any = {
                productId,
                componentType: c.componentType,
                componentNumberCode: c.componentNumberCode,
                revision: c.revision,
                revisionDate: this.toDate(c.revisionDate),
                qaReviewDate: this.toDate(c.qaReviewDate),
                description: c.description,
                upcGtin: c.upcGtin,
                specificationId: this.isUuid(c.specificationId) ? c.specificationId : undefined,
                isCurrentVersion: c.isCurrentVersion,
            };

            if (this.isUuid(c.id)) {
                const match = existing.find((ex) => ex.id === c.id);
                if (match) {
                    Object.assign(match, payload);
                    await repo.save(match);
                    continue;
                }
            }

            await repo.save(repo.create(payload));
        }
    }

    private async syncSampleRequirements(manager: any, productId: string, reqs: any[]): Promise<void> {
        const repo = manager.getRepository(ProductSampleRequirementsEntity);
        const existing = await repo.find({ where: { productId } });
        const incomingIds = new Set(reqs.map((r) => r?.id).filter((id) => this.isUuid(id)));

        for (const ex of existing) {
            if (!incomingIds.has(ex.id)) {
                await repo.remove(ex);
            }
        }

        for (const r of reqs) {
            const payload: any = {
                productId,
                packageSize: r.packageSize,
                qtyForFullTesting: r.qtyForFullTesting ?? r.qtyForTesting,
                qtyForIdTesting: r.qtyForIdTesting,
                qtyForPackagingId: r.qtyForPackagingId,
                qtyForLabTesting: r.qtyForLabTesting,
                qtyForQc: r.qtyForQc,
                qtyForRetainsFull: r.qtyForRetainsFull ?? r.qtyForRetains,
                qtyForRetainsId: r.qtyForRetainsId,
                qtyForRetainsLab: r.qtyForRetainsLab,
                qtyForOtherSamples: r.qtyForOtherSamples,
                noteForIdTesting: r.noteForIdTesting,
                noteForTesting: r.noteForTesting,
                noteForQc: r.noteForQc,
                noteForRetains: r.noteForRetains,
                noteForOtherSamples: r.noteForOtherSamples,
                notes: r.notes,
            };

            if (this.isUuid(r.id)) {
                const match = existing.find((ex) => ex.id === r.id);
                if (match) {
                    Object.assign(match, payload);
                    await repo.save(match);
                    continue;
                }
            }

            await repo.save(repo.create(payload));
        }
    }

    private async syncSpecifications(manager: any, productId: string, specs: any[]): Promise<void> {
        const repo = manager.getRepository(SpecificationsEntity);
        const existing = await repo.find({ where: { productId } });
        const incomingIds = new Set(specs.map((s) => s?.id).filter((id) => this.isUuid(id)));

        for (const ex of existing) {
            if (!incomingIds.has(ex.id)) {
                await repo.remove(ex);
            }
        }

        for (const s of specs) {
            const payload: any = {
                productId,
                specificationType: s.specificationType,
                documentNumber: s.documentNumber,
                revision: s.revision,
                revisionDate: this.toDate(s.revisionDate),
                effectiveDate: this.toDate(s.effectiveDate),
                description: s.description,
                relatedSpecQty: s.relatedSpecQty,
                isMaster: s.isMaster,
                filePathOrReference: s.filePathOrReference,
                isCurrentVersion: s.isCurrentVersion,
                sourceOrganizationId: this.isUuid(s.sourceOrganizationId) ? s.sourceOrganizationId : undefined,
                regulatoryReviewRequired: s.regulatoryReviewRequired,
            };

            if (this.isUuid(s.id)) {
                const match = existing.find((ex) => ex.id === s.id);
                if (match) {
                    Object.assign(match, payload);
                    await repo.save(match);
                    continue;
                }
            }

            await repo.save(repo.create(payload));
        }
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
    async processAndStoreDocument(
        file: Express.Multer.File | undefined,
        userId?: string,
        versionConfig?: {
            clientRecordId?: string;
            targetVersionMajor?: number;
            targetVersionMinor?: number;
            upgradeMajor?: boolean;
            isCreateNew?: boolean;
            comment?: string;
        },
    ): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        // Create document record first
        const doc = await this.mpdDocumentsRepository.save({
            type: 'MasterProductDatabase',
            filename: file.originalname,
            mimeType: file.mimetype,
            storageUri: null, // Will be updated after S3 upload
            uploadedAt: new Date(),
            uploadedBy: userId || null, // Track who uploaded the document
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

            // Store version configuration in the document record for stateless retrieval during callback
            if (versionConfig) {
                // Add userId to version config for notification and audit purposes
                const configWithUserId = { ...versionConfig, userId };
                await this.mpdDocumentsRepository.update({ id: doc.id } as any, { versionConfig: configWithUserId } as any);
                this.logger.log(`Persisted version config for document ${doc.id}: ${JSON.stringify(configWithUserId)}`);
            }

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
            const jobStatus = (doc as any).mlJobStatus;
            const alreadyCompletedOnce =
                jobStatus === 'COMPLETED' || jobStatus === 'FAILED' || jobStatus === 'REJECTED' ||
                (doc as any).parseStatus === 'Parsed' || (doc as any).parseStatus === 'Failed' ||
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

                // Retrieve persisted version config from document
                const versionConfig = (doc as any).versionConfig;
                if (versionConfig) {
                    this.logger.log(`Retrieved version config from document ${documentId}: ${JSON.stringify(versionConfig)}`);
                }

                const mlJobId = doc.mlJobId || payload.jobId;
                this.logger.log(`Using mlJobId for document tracking: ${mlJobId}`);
                await this.storeExtractedData(extractedData, versionConfig, mlJobId);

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

                this.logger.log(`Successfully processed ML callback for MPD document ${documentId}`);

                // Send success notification to the user who uploaded the document
                if ((doc as any).uploadedBy) {
                    try {
                        const isNewVersion = versionConfig && (versionConfig.targetVersionMajor || versionConfig.upgradeMajor);
                        const productCount = extractedData.products?.length || 0;

                        await this.notificationService.create({
                            userId: (doc as any).uploadedBy,
                            type: NotificationType.DOCUMENT_PROCESSING_COMPLETED,
                            category: NotificationCategory.DOCUMENT_WORKFLOW,
                            priority: NotificationPriority.NORMAL,
                            title: isNewVersion ? 'MPD Version Upgrade Successful' : 'MPD Import Successful',
                            message: isNewVersion
                                ? `Master Product Database has been successfully upgraded. ${productCount} product(s) processed.`
                                : `Master Product Database has been successfully imported. ${productCount} product(s) created/updated.`,
                            metadata: {
                                documentId: documentId,
                                productCount: productCount,
                                clientOrganization: extractedData.client_organization_name,
                                confidence: payload.confidence,
                            },
                            relatedEntityId: documentId,
                            relatedEntityType: 'mpd_document',
                        });
                    } catch (notificationError) {
                        this.logger.error(`Failed to send success notification: ${notificationError.message}`);
                    }
                }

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

                // Send failure notification to the user who uploaded the document
                if ((doc as any).uploadedBy) {
                    await this.createNotification((doc as any).uploadedBy, {
                        type: NotificationType.DOCUMENT_PROCESSING_FAILED,
                        title: 'Document processing failed (MPD)',
                        message: `${doc.filename} • We couldn't save extracted data. Please retry import or contact support.`,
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
        upgradeMajor?: string | boolean,
        comment?: string,
    ): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        const upgradeMajorBool =
            typeof upgradeMajor === 'boolean'
                ? upgradeMajor
                : typeof upgradeMajor === 'string'
                    ? upgradeMajor.trim().toLowerCase() === 'true'
                    : undefined;

        const doc = await this.approvedCarrierDocumentsRepository.save({
            uploadedBy,
            clientInformationRecordId: clientRecordId,
            type: 'ApprovedCarrier',
            filename: file.originalname,
            mimeType: file.mimetype,
            storageUri: null,
            uploadedAt: new Date(),
            parseStatus: 'Pending',
            mlExtractionContext: {
                ...(upgradeMajorBool !== undefined ? { upgradeMajor: upgradeMajorBool } : {}),
                ...(comment ? { comment } : {}),
            },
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
        upgradeMajor?: string | boolean,
        comment?: string,
    ): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        const upgradeMajorBool =
            typeof upgradeMajor === 'boolean'
                ? upgradeMajor
                : typeof upgradeMajor === 'string'
                    ? upgradeMajor.trim().toLowerCase() === 'true'
                    : undefined;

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
            mlExtractionContext: {
                ...(upgradeMajorBool !== undefined ? { upgradeMajor: upgradeMajorBool } : {}),
                ...(comment ? { comment } : {}),
            },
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

            const callbackUrl = `${this.mlPipelineService['backendUrl']}/api/v1/products/finished-product-specifications/documents/${doc.id}/ml-callback`;

            // Load base schema (no context enrichment - LLM extracts raw data)
            const schema = await this.mlPipelineService.loadAndEnrichSchema('FinishedProductSpecification', {});

            this.logger.log(`Sending document ${String(doc.id)} to ML pipeline with plain schema (no test method context)`);

            // Send document to ML pipeline with schema
            const mlResponse = await this.mlPipelineService.processDocumentWithCustomSchema(
                {
                    documentId: doc.id,
                    storageUri,
                    documentType: 'FinishedProductSpecification',
                    callbackUrl,
                },
                schema,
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
                message: 'Document uploaded and sent to ML pipeline for processing',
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

    /**
     * Checks if an FPS document is stuck in processing and marks it as failed if needed.
     * A document is considered stuck if it's been in PENDING or RUNNING state for more than 30 minutes.
     * @param doc The FPS document to check
     * @returns true if document was marked as failed, false otherwise
     */
    private async checkAndMarkStuckFPSDocument(doc: any): Promise<boolean> {
        const TIMEOUT_MINUTES = 30;

        if (!doc || !doc.mlJobStatus || !doc.mlProcessingStartedAt) {
            return false;
        }

        // Only check documents in PENDING or RUNNING state
        if (doc.mlJobStatus !== 'PENDING' && doc.mlJobStatus !== 'RUNNING') {
            return false;
        }

        const timeStuck = Math.round(
            (Date.now() - new Date(doc.mlProcessingStartedAt).getTime()) / (1000 * 60)
        );

        // If not stuck yet, return false
        if (timeStuck < TIMEOUT_MINUTES) {
            return false;
        }

        this.logger.warn(
            `Marking FPS document ${doc.id} as FAILED (stuck in ${doc.mlJobStatus} for ${timeStuck} minutes)`
        );

        // Update document to FAILED status
        await this.finishedProductSpecificationDocumentsRepository.update(
            { id: doc.id } as any,
            {
                parseStatus: 'Failed',
                mlJobStatus: 'FAILED',
                mlProcessingCompletedAt: new Date(),
                mlErrorMessage: `Processing timed out after ${timeStuck} minutes. The ML pipeline may have failed to process this document or send a callback. Please try uploading again.`,
            } as any
        );

        // Send notification to the uploader if available
        if (doc.uploadedBy) {
            try {
                await this.createNotification(doc.uploadedBy, {
                    type: NotificationType.DOCUMENT_PROCESSING_FAILED,
                    title: 'Document processing timed out',
                    message: `${doc.filename} • Processing timed out after ${timeStuck} minutes. Please try uploading again.`,
                    actionUrl: `/mpd/products/${doc.productId}?tab=specifications`,
                    metadata: {
                        entityType: 'FINISHED_PRODUCT_SPECIFICATION',
                        documentId: doc.id,
                        mlJobId: doc.mlJobId,
                        status: 'TIMEOUT',
                        productId: doc.productId,
                        timeStuckMinutes: timeStuck,
                    },
                });
            } catch (notificationError) {
                this.logger.debug(`Failed to send timeout notification: ${notificationError.message}`);
            }
        }

        return true;
    }

    async getLatestFinishedProductSpecificationByProductId(productId: string): Promise<any> {
        const documents = await this.finishedProductSpecificationDocumentsRepository.find({
            where: { productId } as any,
            order: { uploadedAt: 'DESC' } as any,
        });

        if (!documents || documents.length === 0) {
            return null;
        }

        const latestDoc = documents[0];

        // Check if document is stuck and mark as failed if needed
        const wasMarkedFailed = await this.checkAndMarkStuckFPSDocument(latestDoc);

        return {
            id: latestDoc.id,
            filename: latestDoc.filename,
            documentTitle: latestDoc.documentTitle,
            documentVersion: latestDoc.documentVersion,
            documentNumber: latestDoc.documentNumber,
            uploadedAt: latestDoc.uploadedAt,
            parseStatus: wasMarkedFailed ? 'Failed' : latestDoc.parseStatus,
            mlJobStatus: wasMarkedFailed ? 'FAILED' : latestDoc.mlJobStatus,
        };
    }

    /**
     * Sync/create specification entry in Master Product Database within a transaction
     */
    private async syncSpecificationEntryInTransaction(
        productId: string,
        documentNumber: string,
        documentVersion: string | null,
        manager: any,
    ): Promise<void> {
        try {
            // Check if specification already exists
            const existingSpec = await manager.query(
                `SELECT id, document_number, revision
                 FROM specifications
                 WHERE product_id = $1
                   AND specification_type = 'Finished Product Specification'
                   AND deleted_at IS NULL
                 LIMIT 1`,
                [productId],
            );

            if (existingSpec && existingSpec.length > 0) {
                // Update existing specification with latest document info
                await manager.query(
                    `UPDATE specifications
                     SET document_number = $1,
                         revision = COALESCE($2, revision),
                         is_current_version = true,
                         updated_at = NOW()
                     WHERE id = $3`,
                    [documentNumber, documentVersion, existingSpec[0].id],
                );
                this.logger.log(
                    `Updated existing specification entry for product ${productId}: ${documentNumber} (${documentVersion})`,
                );
            } else {
                // Create new specification entry
                await manager.query(
                    `INSERT INTO specifications
                        (id, product_id, specification_type, document_number, revision, is_current_version, created_at, updated_at)
                     VALUES (gen_random_uuid(), $1, 'Finished Product Specification', $2, $3, true, NOW(), NOW())`,
                    [productId, documentNumber, documentVersion],
                );
                this.logger.log(
                    `Created new specification entry for product ${productId}: ${documentNumber} (${documentVersion})`,
                );
            }
        } catch (error) {
            // Log error but don't fail the entire review process
            this.logger.error(
                `Failed to sync specification entry for product ${productId}: ${error.message}`,
                error.stack,
            );
        }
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
                const jobStatus = (doc as any).mlJobStatus;
                const alreadyCompletedOnce =
                    jobStatus === 'COMPLETED' || jobStatus === 'FAILED' || jobStatus === 'REJECTED' ||
                    (doc as any).parseStatus === 'Parsed' || (doc as any).parseStatus === 'Failed' ||
                    !!(doc as any).parsedAt;

                if (alreadyCompletedOnce) {
                    this.logger.warn(`Duplicate completed callback ignored for finished product specifications document ${documentId}`);
                    return {
                        status: 'success',
                        confidence: (doc as any).confidence ? (doc as any).confidence * 100 : undefined,
                    };
                }

                if (!payload.resultUrl) {
                    throw new Error('Missing resultUrl in callback payload');
                }

                const extractedData = await this.s3Service.downloadJson(payload.resultUrl);

                // Extract document metadata from the response
                const metadata = extractedData?.metadata || {};
                const documentTitle = metadata?.document_title || null;
                const documentVersion = metadata?.document_version || null;
                const documentNumber = metadata?.document_number || null;

                this.logger.log(
                    `Extracted FPS document metadata: title="${documentTitle}", version="${documentVersion}", number="${documentNumber}"`,
                );

                // Extract raw test specifications from LLM response (new schema format)
                const testSpecifications = extractedData?.test_specifications || extractedData?.extracted_specifications || [];

                this.logger.log(
                    `Processing ${testSpecifications.length} extracted test specifications for product ${doc.productId}`,
                );

                let updatedCount = 0;
                let createdCount = 0;
                let skippedCount = 0;

                await this.productRepository.manager.transaction(async (manager) => {
                    for (const spec of testSpecifications) {
                        const testMethod = spec?.test_method || spec?.matched_test_method || '';
                        const testDescription = spec?.parameter || spec?.matched_test_description || '';
                        const testSpecification = spec?.specification || '';
                        const confidence = spec?.confidence || 1.0;
                        const notes = spec?.notes || '';

                        if (!testMethod) {
                            this.logger.warn('Skipping spec with missing test_method');
                            skippedCount++;
                            continue;
                        }

                        // ADDITIVE STRATEGY: Only update if the row was created from this same document and is still Pending
                        // Never overwrite Complete rows or rows from other document imports
                        // Match based on test_method and test_description only (not test_specifications or test_revision)
                        // This allows detecting when specifications or revisions have changed
                        // Normalize test strings to handle minor formatting differences (spaces, commas, special chars)
                        const normalizedTestMethod = this.normalizeTestString(testMethod);
                        const normalizedTestDescription = this.normalizeTestString(testDescription);

                        // SQL normalization below mirrors normalizeTestString() TypeScript function:
                        // 1. LOWER(TRIM()) - lowercase and trim
                        // 2. REGEXP_REPLACE(..., '[,;:.]', '', 'g') - remove punctuation
                        // 3. REGEXP_REPLACE(..., '[≥≤±]', '', 'g') - remove special chars
                        // 4. REPLACE(..., 'µ', 'm') - replace micro symbol with 'm'
                        // 5. REGEXP_REPLACE(..., '\\s+', ' ', 'g') - normalize multiple spaces to single space
                        // 6. TRIM() - final trim

                        const existingPendingFromSameDoc = await manager.query(
                            `SELECT id, test_method, test_description, test_specifications, status
                             FROM product_testing_requirements
                             WHERE product_id = $1
                               AND TRIM(REGEXP_REPLACE(REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(LOWER(TRIM(test_method)), '[,;:.]', '', 'g'), '[≥≤±]', '', 'g'), 'µ', 'm'), '\\s+', ' ', 'g')) = $2
                               AND TRIM(REGEXP_REPLACE(REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(LOWER(TRIM(COALESCE(test_description, ''))), '[,;:.]', '', 'g'), '[≥≤±]', '', 'g'), 'µ', 'm'), '\\s+', ' ', 'g')) = $3
                               AND extracted_from_document_id = $4
                               AND status = 'Pending'
                               AND deleted_at IS NULL
                             LIMIT 1`,
                            [doc.productId, normalizedTestMethod, normalizedTestDescription, documentId],
                        );

                        if (existingPendingFromSameDoc && existingPendingFromSameDoc.length > 0) {
                            // Update only if it's from the same document and still pending (re-import scenario)
                            await manager.query(
                                `UPDATE product_testing_requirements
                                 SET test_specifications = $1,
                                     extraction_confidence = $2,
                                     extraction_notes = $3,
                                     last_extracted_at = NOW(),
                                     updated_at = NOW()
                                 WHERE id = $4`,
                                [testSpecification, confidence, notes, existingPendingFromSameDoc[0].id],
                            );
                            updatedCount++;
                            this.logger.log(
                                `Updated pending test_method="${testMethod}" from same document → status=Pending`,
                            );
                        } else {
                            // Check if there's a matching Complete row (for highlighting in review)
                            // Match based on test_method and test_description only (not test_specifications or test_revision)
                            // This allows catching when specifications or revisions have changed
                            // Use normalized strings to handle minor formatting differences
                            const matchingCompleteRow = await manager.query(
                                `SELECT id, test_specifications
                                 FROM product_testing_requirements
                                 WHERE product_id = $1
                                   AND TRIM(REGEXP_REPLACE(REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(LOWER(TRIM(test_method)), '[,;:.]', '', 'g'), '[≥≤±]', '', 'g'), 'µ', 'm'), '\\s+', ' ', 'g')) = $2
                                   AND TRIM(REGEXP_REPLACE(REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(LOWER(TRIM(COALESCE(test_description, ''))), '[,;:.]', '', 'g'), '[≥≤±]', '', 'g'), 'µ', 'm'), '\\s+', ' ', 'g')) = $3
                                   AND status = 'Complete'
                                   AND deleted_at IS NULL
                                 LIMIT 1`,
                                [doc.productId, normalizedTestMethod, normalizedTestDescription],
                            );

                            const matchedCompleteId = matchingCompleteRow?.[0]?.id || null;

                            // Always create new row (additive approach)
                            // This ensures we never overwrite Complete rows or pending rows from other imports
                            await manager.query(
                                `INSERT INTO product_testing_requirements
                                    (id, product_id, test_method, test_description, test_specifications,
                                     extraction_confidence, extraction_notes, last_extracted_at,
                                     extracted_from_document_id, matched_complete_requirement_id,
                                     status, is_required, uic_required, created_at, updated_at)
                                 VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, NOW(), $7, $8, 'Pending', true, false, NOW(), NOW())`,
                                [doc.productId, testMethod, testDescription, testSpecification, confidence, notes, documentId, matchedCompleteId],
                            );
                            createdCount++;

                            if (matchedCompleteId) {
                                this.logger.log(
                                    `Created pending test_method="${testMethod}" (MATCHES existing Complete row ${matchedCompleteId})`,
                                );
                            } else {
                                this.logger.log(
                                    `Created new test_method="${testMethod}" desc="${testDescription}" (NEW requirement)`,
                                );
                            }
                        }
                    }
                });

                this.logger.log(
                    `Extraction complete: ${updatedCount} updated, ${createdCount} created, ${skippedCount} skipped (all set to Pending)`,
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
                        documentTitle,
                        documentVersion,
                        documentNumber,
                    } as any,
                );

                const pendingCount = updatedCount + createdCount;
                if ((doc as any).uploadedBy && pendingCount > 0) {
                    await this.createNotification((doc as any).uploadedBy, {
                        type: NotificationType.PENDING_TESTING_REQUIREMENTS,
                        title: 'Pending testing requirements need review',
                        message: `${doc.filename} • ${pendingCount} testing requirement${pendingCount > 1 ? 's' : ''} extracted and awaiting your review.`,
                        actionUrl: `/mpd/products/${doc.productId}`,
                        metadata: {
                            entityType: 'FINISHED_PRODUCT_SPECIFICATION',
                            documentId,
                            mlJobId: doc.mlJobId,
                            status: 'COMPLETED',
                            confidence: payload.confidence,
                            productId: doc.productId,
                            pendingCount,
                        },
                    });
                }

                return {
                    status: 'success',
                    confidence: payload.confidence,
                    pendingCount,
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
                        actionUrl: `/mpd/products/${doc.productId}`,
                        metadata: { entityType: 'FINISHED_PRODUCT_SPECIFICATION', documentId, mlJobId: doc.mlJobId, status: 'FAILED', errorMessage: error.message, productId: doc.productId },
                    });
                }
                throw error;
            }
        }

        return { status: 'unknown' };
    }

    async processSampleRequestSummaryDocument(
        file: Express.Multer.File,
        userId: string,
        clientRecordId: string,
        versionConfig: {
            targetVersionMajor?: number;
            targetVersionMinor?: number;
            upgradeMajor?: boolean;
            comment?: string;
        },
    ): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        const doc = await this.mpdDocumentsRepository.save({
            type: 'SampleRequestSummary',
            filename: file.originalname,
            mimeType: file.mimetype,
            storageUri: null,
            uploadedAt: new Date(),
            uploadedBy: userId,
            parseStatus: 'Pending',
            versionConfig: { ...versionConfig, clientRecordId, userId },
        } as any);

        try {
            const { storageUri, sha256 } = await this.s3Service.uploadDocument({
                type: 'sample-request-summary',
                file,
                productId: clientRecordId,
                documentId: doc.id,
            });

            await this.mpdDocumentsRepository.update(
                { id: doc.id } as any,
                {
                    storageUri,
                    sha256,
                } as any,
            );

            const callbackUrl = `${this.mlPipelineService['backendUrl']}/api/v1/products/sample-request-summary/documents/${doc.id}/ml-callback`;

            const schema = await this.mlPipelineService.loadAndEnrichSchema('SampleRequestSummary', {});

            const mlResponse = await this.mlPipelineService.processDocumentWithCustomSchema(
                {
                    documentId: doc.id,
                    storageUri,
                    documentType: 'SampleRequestSummary',
                    callbackUrl,
                },
                schema,
            );

            await this.mpdDocumentsRepository.update(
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
                documentType: 'SampleRequestSummary',
                status: 'processing',
                mlJobId: mlResponse.jobId,
                message: 'Sample request summary uploaded and sent to ML pipeline for processing',
            };
        } catch (error) {
            await this.mpdDocumentsRepository.update({ id: doc.id } as any, { parseStatus: 'Failed' } as any);
            this.logger.error(`Failed to process sample request summary document ${doc.id}: ${error.message}`, error.stack);
            throw error;
        }
    }

    async handleSampleRequestSummaryMLCallback(documentId: string, payload: any): Promise<any> {
        this.logger.log(`Received ML callback for Sample Request Summary document ${documentId}: ${JSON.stringify(payload)}`);

        const doc = await this.mpdDocumentsRepository.findOne({ where: { id: documentId } as any });
        if (!doc) {
            throw new BadRequestException('Document not found');
        }

        if (!this.mlPipelineService.validateCallbackPayload(payload)) {
            throw new BadRequestException('Invalid callback payload');
        }

        const versionConfig = (doc as any).versionConfig || {};
        const clientRecordId = versionConfig.clientRecordId;
        const userId = versionConfig.userId || (doc as any).uploadedBy;

        if (!clientRecordId) {
            throw new BadRequestException('Missing clientRecordId in document versionConfig');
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
                    `Duplicate failure callback ignored for Sample Request Summary document ${documentId} (status=${payload.status})`,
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

            if (userId) {
                await this.createNotification(userId, {
                    type:
                        payload.status === 'REJECTED'
                            ? NotificationType.DOCUMENT_PROCESSING_REJECTED
                            : NotificationType.DOCUMENT_PROCESSING_FAILED,
                    title: `Document processing ${payload.status === 'REJECTED' ? 'rejected' : 'failed'} (Sample Request Summary)`,
                    message: `${(doc as any).filename} • ${extractedErrorMessage}`,
                    actionUrl: `/mpd/products`,
                    metadata: { entityType: 'SAMPLE_REQUEST_SUMMARY', documentId, mlJobId: (doc as any).mlJobId, status: payload.status, clientRecordId },
                });
            }

            return { status: 'failed', message: extractedErrorMessage };
        }

        if (payload.status === 'COMPLETED') {
            try {
                const jobStatus = (doc as any).mlJobStatus;
                const alreadyCompletedOnce =
                    jobStatus === 'COMPLETED' || jobStatus === 'FAILED' || jobStatus === 'REJECTED' ||
                    (doc as any).parseStatus === 'Parsed' || (doc as any).parseStatus === 'Failed' ||
                    !!(doc as any).parsedAt;

                if (alreadyCompletedOnce) {
                    this.logger.warn(`Duplicate completed callback ignored for sample request summary document ${documentId}`);
                    return {
                        status: 'success',
                        confidence: (doc as any).confidence ? (doc as any).confidence * 100 : undefined,
                    };
                }

                if (!payload.resultUrl) {
                    throw new Error('Missing resultUrl in callback payload');
                }

                const extractedData = await this.s3Service.downloadJson(payload.resultUrl);
                const extractedRows: any[] = Array.isArray(extractedData)
                    ? extractedData
                    : extractedData && (extractedData.metadata || extractedData.sample_distributions)
                        ? [extractedData]
                        : [];

                const normalizeQtyString = (value: any): string | null => {
                    if (value === null || value === undefined) {
                        return null;
                    }

                    if (typeof value === 'number' && Number.isFinite(value)) {
                        return String(value);
                    }

                    if (typeof value === 'string') {
                        const trimmed = value.trim();
                        if (!trimmed) {
                            return null;
                        }
                        const upper = trimmed.toUpperCase();
                        if (upper === 'N/A' || upper === 'NA') {
                            return 'NA';
                        }
                        return trimmed;
                    }

                    return String(value);
                };

                const normalizeRequiredQty = (value: any, fallback: string = 'NA'): string => {
                    return normalizeQtyString(value) ?? fallback;
                };

                const normalizeOptionalQty = (value: any): string | null => {
                    const normalized = normalizeQtyString(value);
                    return normalized === 'NA' ? null : normalized;
                };

                const versionComment = versionConfig.comment;
                const affectedProductIds = new Set<string>();

                await this.productRepository.manager.transaction(async (manager) => {
                    const oldByProductId = new Map<string, any>();

                    for (const extractedRow of extractedRows) {
                        const metadata = extractedRow?.metadata || {};
                        const productName = metadata?.product_name?.value;
                        const productCode = metadata?.product_code?.value;

                        if (!productName && !productCode) {
                            continue;
                        }

                        const distRaw = extractedRow?.sample_distributions;
                        const sampleDistributions = Array.isArray(distRaw) ? distRaw : distRaw ? [distRaw] : [];

                        this.logger.log(
                            `Processing sample request for client ${clientRecordId}: productName="${productName}", productCode="${productCode}"`,
                        );

                        const productRows = await manager.query(
                            `SELECT p.id
                             FROM products p
                             INNER JOIN client_information_record_products cirp ON cirp.product_id = p.id
                             WHERE cirp.client_information_record_id = $1
                               AND p.deleted_at IS NULL
                               AND (
                                   LOWER(p.product_name) = LOWER($2)
                                   OR LOWER(p.product_item_code) = LOWER($3)
                               )`,
                            [clientRecordId, productName || '', productCode || ''],
                        );

                        if (productRows.length === 0) {
                            this.logger.warn(
                                `No products found for client ${clientRecordId} with name="${productName}" or code="${productCode}"`,
                            );
                            continue;
                        }

                        for (const row of productRows) {
                            const productId = row.id;
                            affectedProductIds.add(productId);

                            if (!oldByProductId.has(productId)) {
                                const oldProductData = await this.fetchCompleteProductData(productId, manager);
                                oldByProductId.set(productId, oldProductData);
                            }

                            for (const dist of sampleDistributions) {
                                const packageSize = dist?.package_size?.value || 'N/A';

                                const sampleRequirement: any = {
                                    productId,
                                    packageSize,
                                    qtyForFullTesting: normalizeRequiredQty(dist?.qty_for_full_testing?.value),
                                    qtyForIdTesting: normalizeOptionalQty(dist?.qty_for_id_testing?.value),
                                    qtyForPackagingId: normalizeOptionalQty(dist?.qty_for_packaging_id?.value),
                                    qtyForLabTesting: normalizeOptionalQty(dist?.qty_for_lab_testing?.value),
                                    qtyForQc: 'NA',
                                    qtyForRetainsFull: normalizeRequiredQty(dist?.qty_for_retains_full?.value),
                                    qtyForRetainsId: normalizeOptionalQty(dist?.qty_for_retains_id?.value),
                                    qtyForRetainsLab: normalizeOptionalQty(dist?.qty_for_retains_lab?.value),
                                    qtyForOtherSamples: 'NA',
                                    noteForIdTesting: null,
                                    noteForTesting: null,
                                    noteForQc: null,
                                    noteForRetains: null,
                                    noteForOtherSamples: null,
                                    notes: null,
                                };

                                const existing = await manager.query(
                                    `SELECT id
                                     FROM product_sample_requirements
                                     WHERE product_id = $1
                                       AND deleted_at IS NULL
                                     LIMIT 1`,
                                    [productId],
                                );

                                if (existing && existing.length > 0) {
                                    await manager.query(
                                        `UPDATE product_sample_requirements
                                         SET package_size = $1,
                                             qty_for_full_testing = $2,
                                             qty_for_id_testing = $3,
                                             qty_for_packaging_id = $4,
                                             qty_for_lab_testing = $5,
                                             qty_for_retains_full = $6,
                                             qty_for_retains_id = $7,
                                             qty_for_retains_lab = $8,
                                             updated_at = NOW()
                                         WHERE id = $9`,
                                        [
                                            packageSize,
                                            sampleRequirement.qtyForFullTesting,
                                            sampleRequirement.qtyForIdTesting,
                                            sampleRequirement.qtyForPackagingId,
                                            sampleRequirement.qtyForLabTesting,
                                            sampleRequirement.qtyForRetainsFull,
                                            sampleRequirement.qtyForRetainsId,
                                            sampleRequirement.qtyForRetainsLab,
                                            existing[0].id,
                                        ],
                                    );
                                } else {
                                    await manager.getRepository('ProductSampleRequirementsEntity').save(sampleRequirement);
                                }
                            }
                        }
                    }

                    for (const productId of affectedProductIds) {
                        const oldProductData = oldByProductId.get(productId);
                        if (!oldProductData) {
                            continue;
                        }

                        const newProductData = await this.fetchCompleteProductData(productId, manager);

                        await this.productVersioningService.trackChanges(
                            productId,
                            oldProductData,
                            newProductData,
                            versionConfig.targetVersionMajor,
                            versionConfig.targetVersionMinor,
                            userId,
                            manager,
                            versionComment,
                        );
                    }
                });

                await this.mpdDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        parsedAt: new Date(),
                        parseStatus: 'Parsed',
                        confidence: payload.confidence ? payload.confidence / 100 : null,
                        mlJobStatus: 'COMPLETED',
                        mlProcessingCompletedAt: new Date(),
                    } as any,
                );

                if (userId) {
                    if (affectedProductIds.size > 0) {
                        await this.createNotification(userId, {
                            type: NotificationType.DOCUMENT_PROCESSING_COMPLETED,
                            title: 'Sample request summary processed successfully',
                            message: `${(doc as any).filename} • ${affectedProductIds.size} product${affectedProductIds.size > 1 ? 's' : ''} updated with sample requirements.`,
                            actionUrl: `/mpd/products`,
                            metadata: {
                                entityType: 'SAMPLE_REQUEST_SUMMARY',
                                documentId,
                                mlJobId: (doc as any).mlJobId,
                                status: 'COMPLETED',
                                confidence: payload.confidence,
                                clientRecordId,
                                productCount: affectedProductIds.size,
                            },
                        });
                    } else {
                        await this.createNotification(userId, {
                            type: NotificationType.DOCUMENT_PROCESSING_COMPLETED,
                            title: 'No products found for sample request',
                            message: `${(doc as any).filename} • No products matched the extracted product name or code. Please verify the document or create the product first.`,
                            actionUrl: `/mpd/products`,
                            metadata: {
                                entityType: 'SAMPLE_REQUEST_SUMMARY',
                                documentId,
                                mlJobId: (doc as any).mlJobId,
                                status: 'COMPLETED',
                                confidence: payload.confidence,
                                clientRecordId,
                                productCount: 0,
                            },
                        });
                    }
                }

                return {
                    status: 'success',
                    confidence: payload.confidence,
                    productCount: affectedProductIds.size,
                };
            } catch (error) {
                await this.mpdDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        parseStatus: 'Failed',
                        mlJobStatus: 'FAILED',
                        mlProcessingCompletedAt: new Date(),
                        mlErrorMessage: `Failed to process extracted data: ${error.message}`,
                    } as any,
                );

                if (userId) {
                    await this.createNotification(userId, {
                        type: NotificationType.DOCUMENT_PROCESSING_FAILED,
                        title: 'Document processing failed (Sample Request Summary)',
                        message: `${(doc as any).filename} • We couldn't save extracted data. Please retry import or contact support.`,
                        actionUrl: `/mpd/products`,
                        metadata: { entityType: 'SAMPLE_REQUEST_SUMMARY', documentId, mlJobId: (doc as any).mlJobId, status: 'FAILED', errorMessage: error.message, clientRecordId },
                    });
                }
                throw error;
            }
        }

        return { status: 'unknown' };
    }

    async reviewPendingTestingRequirements(
        productId: string,
        payload: {
            upserts: Array<{
                id?: string;
                testMethod?: string;
                testDescription?: string;
                testSpecifications?: string;
                testRevision?: string;
                isIdentity?: boolean;
                isConfirmatory?: boolean;
                isRelease?: boolean;
                isFull?: boolean;
            }>;
            deletes: string[];
            upgradeMajor: boolean;
            comment: string;
            fpsDocumentMetadata?: {
                documentTitle?: string;
                documentVersion?: string;
                documentNumber?: string;
            };
        },
        userId: string,
    ): Promise<any> {
        await this.findOne(productId);

        const upserts = payload?.upserts || [];
        const deletes = payload?.deletes || [];
        const effectiveUpgradeMajor = payload?.upgradeMajor;
        const effectiveComment = payload?.comment;

        if (upserts.length === 0 && deletes.length === 0) {
            throw new BadRequestException('At least one change (upsert or delete) is required');
        }
        if (!effectiveComment?.trim()) {
            throw new BadRequestException('Comment is required');
        }

        const invalidUpsert = upserts.find((r) => !String(r?.testMethod || '').trim());
        if (invalidUpsert) {
            throw new BadRequestException('testMethod is required for all upsert rows');
        }

        await this.productRepository.manager.transaction(async (manager) => {
            const oldProductData = await this.fetchCompleteProductData(productId, manager);

            // Deletes (soft delete)
            for (const id of deletes) {
                if (!id) {
                    continue;
                }

                const res = await manager.query(
                    `UPDATE product_testing_requirements
                     SET deleted_at = NOW(), updated_at = NOW()
                     WHERE id = $1 AND product_id = $2 AND deleted_at IS NULL
                     RETURNING id`,
                    [id, productId],
                );


                if (!res || res.length === 0) {
                    const exists = await manager.query(
                        `SELECT id FROM product_testing_requirements WHERE id = $1 AND product_id = $2 LIMIT 1`,
                        [id, productId],
                    );
                    if (!exists || exists.length === 0) {
                        throw new BadRequestException(`Testing requirement ${id} not found for this product`);
                    }
                }
            }

            // Upserts: update existing or create new
            for (const req of upserts) {
                const testMethod = String(req?.testMethod || '').trim();
                const testDescription = String(req?.testDescription ?? '').trim();
                const testSpecifications = String(req?.testSpecifications ?? '').trim();
                const testRevision = String(req?.testRevision ?? '').trim();
                const isIdentity = req?.isIdentity ?? false;
                const isConfirmatory = req?.isConfirmatory ?? false;
                const isRelease = req?.isRelease ?? false;
                const isFull = req?.isFull ?? false;

                // Normalize for comparison to handle minor formatting differences
                const normalizedTestMethod = this.normalizeTestString(testMethod);
                const normalizedTestDescription = this.normalizeTestString(testDescription);
                const normalizedTestSpecifications = this.normalizeTestString(testSpecifications);
                const normalizedTestRevision = this.normalizeTestString(testRevision);

                // SQL normalization logic mirrors the normalizeTestString TypeScript function to ensure consistent matching:
                // 1. LOWER() - convert to lowercase
                // 2. TRIM() - remove leading/trailing whitespace
                // 3. REPLACE(..., ',', '') - remove commas
                // 4. REPLACE(..., ';', '') - remove semicolons
                // 5. REPLACE(..., ':', '') - remove colons
                // 6. REPLACE(..., '.', '') - remove periods
                // 7. REPLACE(..., '≥', '') - remove greater-than-or-equal symbol
                // 8. REPLACE(..., '≤', '') - remove less-than-or-equal symbol
                // 9. REPLACE(..., '±', '') - remove plus-minus symbol
                // 10. REPLACE(..., 'µ', 'm') - replace micro symbol with 'm'
                // 11. REGEXP_REPLACE(..., '\\s+', ' ', 'g') - normalize multiple spaces to single space
                const matchingCompleteRows = await manager.query(
                    `SELECT id
                     FROM product_testing_requirements
                     WHERE product_id = $1
                       AND status = 'Complete'
                       AND deleted_at IS NULL
                       AND REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(TRIM(test_method)), ',', ''), ';', ''), ':', ''), '.', ''), '≥', ''), '≤', ''), '±', ''), 'µ', 'm'), '\\s+', ' ', 'g') = $2
                       AND REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(TRIM(COALESCE(test_description, ''))), ',', ''), ';', ''), ':', ''), '.', ''), '≥', ''), '≤', ''), '±', ''), 'µ', 'm'), '\\s+', ' ', 'g') = $3
                       AND REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(TRIM(COALESCE(test_specifications, ''))), ',', ''), ';', ''), ':', ''), '.', ''), '≥', ''), '≤', ''), '±', ''), 'µ', 'm'), '\\s+', ' ', 'g') = $4
                       AND REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(TRIM(COALESCE(test_revision, ''))), ',', ''), ';', ''), ':', ''), '.', ''), '≥', ''), '≤', ''), '±', ''), 'µ', 'm'), '\\s+', ' ', 'g') = $5
                     LIMIT 1`,
                    [productId, normalizedTestMethod, normalizedTestDescription, normalizedTestSpecifications, normalizedTestRevision],
                );
                const matchingCompleteId: string | undefined = matchingCompleteRows?.[0]?.id;

                if (req.id) {
                    // Check if this pending row has a matched Complete row
                    const pendingRowData = await manager.query(
                        `SELECT id, status, matched_complete_requirement_id
                         FROM product_testing_requirements
                         WHERE id = $1
                           AND product_id = $2
                           AND deleted_at IS NULL
                         LIMIT 1`,
                        [req.id, productId],
                    );

                    const matchedCompleteRequirementId = pendingRowData?.[0]?.matched_complete_requirement_id;

                    // If this pending row matches an existing Complete row
                    if (matchedCompleteRequirementId && pendingRowData?.[0]?.status === 'Pending') {
                        // First, fetch the matched Complete row to check if there are any changes
                        const matchedCompleteRow = await manager.query(
                            `SELECT test_method, test_description, test_specifications, test_revision,
                                    is_identity, is_confirmatory, is_release, is_full
                             FROM product_testing_requirements
                             WHERE id = $1
                               AND product_id = $2
                               AND deleted_at IS NULL
                             LIMIT 1`,
                            [matchedCompleteRequirementId, productId],
                        );

                        if (matchedCompleteRow && matchedCompleteRow.length > 0) {
                            const oldRow = matchedCompleteRow[0];

                            // Compare all relevant fields to check if anything actually changed
                            // Use normalized comparison for text fields to ignore minor formatting differences
                            const hasChanges =
                                this.normalizeTestString(oldRow.test_method || '') !== normalizedTestMethod ||
                                this.normalizeTestString(oldRow.test_description || '') !== normalizedTestDescription ||
                                this.normalizeTestString(oldRow.test_specifications || '') !== normalizedTestSpecifications ||
                                this.normalizeTestString(oldRow.test_revision || '') !== normalizedTestRevision ||
                                oldRow.is_identity !== isIdentity ||
                                oldRow.is_confirmatory !== isConfirmatory ||
                                oldRow.is_release !== isRelease ||
                                oldRow.is_full !== isFull;

                            if (hasChanges) {
                                // Only replace if there are actual changes
                                // Soft-delete the old Complete row
                                await manager.query(
                                    `UPDATE product_testing_requirements
                                     SET deleted_at = NOW(), updated_at = NOW()
                                     WHERE id = $1
                                       AND product_id = $2
                                       AND deleted_at IS NULL`,
                                    [matchedCompleteRequirementId, productId],
                                );

                                // Upgrade the pending row to Complete with new values
                                await manager.query(
                                    `UPDATE product_testing_requirements
                                     SET status = 'Complete',
                                         test_method = $1,
                                         test_description = $2,
                                         test_specifications = $3,
                                         test_revision = $4,
                                         is_identity = $5,
                                         is_confirmatory = $6,
                                         is_release = $7,
                                         is_full = $8,
                                         matched_complete_requirement_id = NULL,
                                         updated_at = NOW()
                                     WHERE id = $9
                                       AND product_id = $10
                                       AND deleted_at IS NULL`,
                                    [
                                        testMethod,
                                        testDescription,
                                        testSpecifications,
                                        testRevision,
                                        isIdentity,
                                        isConfirmatory,
                                        isRelease,
                                        isFull,
                                        req.id,
                                        productId,
                                    ],
                                );

                                this.logger.log(
                                    `Replaced Complete row ${matchedCompleteRequirementId} with Pending row ${req.id} for test "${testMethod}" (changes detected)`,
                                );
                            } else {
                                // No changes - just delete the pending row and keep the Complete row as-is
                                await manager.query(
                                    `UPDATE product_testing_requirements
                                     SET deleted_at = NOW(), updated_at = NOW()
                                     WHERE id = $1
                                       AND product_id = $2
                                       AND deleted_at IS NULL`,
                                    [req.id, productId],
                                );

                                this.logger.log(
                                    `No changes detected for matched row ${matchedCompleteRequirementId}, deleted pending row ${req.id} for test "${testMethod}"`,
                                );
                            }
                        }
                        continue;
                    }

                    // Legacy duplicate detection logic (for rows without matchedCompleteRequirementId)
                    if (matchingCompleteId && matchingCompleteId !== req.id) {
                        if (pendingRowData?.[0]?.status === 'Pending') {
                            await manager.query(
                                `UPDATE product_testing_requirements
                                 SET is_identity = $1,
                                     is_confirmatory = $2,
                                     is_release = $3,
                                     is_full = $4,
                                     updated_at = NOW()
                                 WHERE id = $5
                                   AND product_id = $6
                                   AND deleted_at IS NULL`,
                                [isIdentity, isConfirmatory, isRelease, isFull, matchingCompleteId, productId],
                            );

                            await manager.query(
                                `UPDATE product_testing_requirements
                                 SET deleted_at = NOW(), updated_at = NOW()
                                 WHERE id = $1
                                   AND product_id = $2
                                   AND deleted_at IS NULL`,
                                [req.id, productId],
                            );

                            continue;
                        }
                    }

                    // Normal update for existing row
                    const updateFields: any = {
                        status: 'Complete',
                        updated_at: new Date(),
                        test_method: testMethod,
                        test_description: testDescription,
                        test_specifications: testSpecifications,
                        test_revision: testRevision,
                        is_identity: isIdentity,
                        is_confirmatory: isConfirmatory,
                        is_release: isRelease,
                        is_full: isFull,
                    };

                    const setClauses = Object.keys(updateFields)
                        .map((key, i) => `"${key}" = $${i + 3}`)
                        .join(', ');
                    const values = Object.values(updateFields);

                    const result = await manager.query(
                        `UPDATE product_testing_requirements
                         SET ${setClauses}
                         WHERE id = $1 AND product_id = $2 AND deleted_at IS NULL
                         RETURNING id`,
                        [req.id, productId, ...values],
                    );

                    if (!result || result.length === 0) {
                        const exists = await manager.query(
                            `SELECT id FROM product_testing_requirements WHERE id = $1 AND product_id = $2 AND deleted_at IS NULL LIMIT 1`,
                            [req.id, productId],
                        );
                        if (!exists || exists.length === 0) {
                            throw new BadRequestException(`Testing requirement ${req.id} not found for this product`);
                        }
                    }
                } else {
                    if (matchingCompleteId) {
                        await manager.query(
                            `UPDATE product_testing_requirements
                             SET is_identity = $1,
                                 is_confirmatory = $2,
                                 is_release = $3,
                                 is_full = $4,
                                 updated_at = NOW()
                             WHERE id = $5
                               AND product_id = $6
                               AND deleted_at IS NULL`,
                            [isIdentity, isConfirmatory, isRelease, isFull, matchingCompleteId, productId],
                        );
                        continue;
                    }

                    await manager.query(
                        `INSERT INTO product_testing_requirements
                            (id, product_id, test_method, test_description, test_specifications, test_revision,
                             is_identity, is_confirmatory, is_release, is_full,
                             status, is_required, uic_required, created_at, updated_at)
                         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, 'Complete', true, false, NOW(), NOW())`,
                        [
                            productId,
                            testMethod,
                            testDescription,
                            testSpecifications,
                            testRevision,
                            isIdentity,
                            isConfirmatory,
                            isRelease,
                            isFull,
                        ],
                    );
                }
            }

            // Update FPS document metadata if provided
            if (payload.fpsDocumentMetadata) {
                const { documentTitle, documentVersion, documentNumber } = payload.fpsDocumentMetadata;

                if (documentTitle || documentVersion || documentNumber) {
                    // Find the latest FPS document for this product
                    const latestFpsDoc = await manager.query(
                        `SELECT id FROM finished_product_specification_documents
                         WHERE product_id = $1
                         AND deleted_at IS NULL
                         ORDER BY uploaded_at DESC
                         LIMIT 1`,
                        [productId],
                    );

                    if (latestFpsDoc && latestFpsDoc.length > 0) {
                        const fpsDocId = latestFpsDoc[0].id;

                        // Update the FPS document with the metadata
                        await manager.query(
                            `UPDATE finished_product_specification_documents
                             SET document_title = COALESCE($1, document_title),
                                 document_version = COALESCE($2, document_version),
                                 document_number = COALESCE($3, document_number),
                                 updated_at = NOW()
                             WHERE id = $4`,
                            [documentTitle, documentVersion, documentNumber, fpsDocId],
                        );

                        this.logger.log(
                            `Updated FPS document ${fpsDocId} metadata: title="${documentTitle}", version="${documentVersion}", number="${documentNumber}"`,
                        );

                        // Sync specification entry to Master Product Database
                        if (documentNumber) {
                            await this.syncSpecificationEntryInTransaction(
                                productId,
                                documentNumber,
                                documentVersion || null,
                                manager,
                            );
                        }
                    }
                }
            }

            // Upgrade version
            const currentRows = await manager.query(
                `SELECT version_major, version_minor FROM products WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
                [productId],
            );

            if (currentRows && currentRows.length > 0) {
                const currentMajor = currentRows[0].version_major ?? 1;
                const currentMinor = currentRows[0].version_minor ?? 0;
                const nextMajor = effectiveUpgradeMajor ? currentMajor + 1 : currentMajor;
                const nextMinor = effectiveUpgradeMajor ? 0 : currentMinor + 1;

                await manager.query(
                    `UPDATE products SET version_major = $1, version_minor = $2, version_created_at = NOW(), updated_at = NOW() WHERE id = $3`,
                    [nextMajor, nextMinor, productId],
                );
            }

            // Track version changes
            const versionRows = await manager.query(
                `SELECT version_major, version_minor FROM products WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
                [productId],
            );
            const versionMajor = versionRows?.[0]?.version_major ?? 1;
            const versionMinor = versionRows?.[0]?.version_minor ?? 0;

            // Get the ml_job_id from the latest FPS document (if exists) to track document metadata in version history
            let mlJobId: string | undefined = undefined;
            const latestFpsDocForTracking = await manager.query(
                `SELECT ml_job_id FROM finished_product_specification_documents
                 WHERE product_id = $1
                 AND deleted_at IS NULL
                 AND ml_job_id IS NOT NULL
                 ORDER BY uploaded_at DESC
                 LIMIT 1`,
                [productId],
            );
            if (latestFpsDocForTracking && latestFpsDocForTracking.length > 0) {
                mlJobId = latestFpsDocForTracking[0].ml_job_id;
            }

            await this.trackProductVersionChanges(
                productId,
                versionMajor,
                versionMinor,
                manager,
                oldProductData,
                userId,
                mlJobId,
                effectiveComment,
            );
        });

        return {
            status: 'success',
            message: `Testing requirements reviewed and version upgraded`,
        };
    }

    async rejectPendingTestingRequirements(
        productId: string,
        comment: string | undefined,
        userId: string,
    ): Promise<{ success: boolean; deletedCount: number }> {
        await this.findOne(productId);

        const result = await this.productRepository.manager.query(
            `UPDATE product_testing_requirements
             SET deleted_at = NOW(), updated_at = NOW()
             WHERE product_id = $1 AND status = 'Pending' AND deleted_at IS NULL
             RETURNING id`,
            [productId],
        );

        const deletedCount = result?.length || 0;

        // Log rejection for audit purposes
        if (deletedCount > 0) {
            this.logger.log(
                `User ${userId} rejected ${deletedCount} pending testing requirements for product ${productId}${comment ? `: ${comment}` : ''}`,
            );
        }

        return { success: true, deletedCount };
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
                const jobStatus = (doc as any).mlJobStatus;
                const alreadyCompletedOnce =
                    jobStatus === 'COMPLETED' || jobStatus === 'FAILED' || jobStatus === 'REJECTED' ||
                    (doc as any).parseStatus === 'Parsed' || (doc as any).parseStatus === 'Failed' ||
                    !!(doc as any).parsedAt;

                if (alreadyCompletedOnce) {
                    this.logger.warn(`Duplicate completed callback ignored for approved carriers document ${documentId}`);
                    return {
                        status: 'success',
                        confidence: (doc as any).confidence ? (doc as any).confidence * 100 : undefined,
                    };
                }

                if (!payload.resultUrl) {
                    throw new Error('Missing resultUrl in callback payload');
                }

                const extractedData = await this.s3Service.downloadJson(payload.resultUrl);

                const upgradeMajor = (doc as any)?.mlExtractionContext?.upgradeMajor;
                const versionComment = (doc as any)?.mlExtractionContext?.comment;

                await this.productRepository.manager.transaction(async (manager) => {
                    const productGroups = extractedData?.product_shipping_data;
                    const affectedProductIds = new Set<string>();

                    if (Array.isArray(productGroups)) {
                        for (const group of productGroups) {
                            const productName = group?.product_name;
                            if (!productName) {
                                continue;
                            }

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
                                [doc.clientInformationRecordId, productName],
                            );

                            const productId = productRows?.[0]?.id;
                            if (productId) {
                                affectedProductIds.add(productId);
                            }
                        }
                    }

                    const oldByProductId = new Map<string, any>();
                    for (const productId of affectedProductIds) {
                        const oldData = await this.fetchCompleteProductData(productId, manager);
                        oldByProductId.set(productId, oldData);
                    }

                    if (typeof upgradeMajor === 'boolean') {
                        for (const productId of affectedProductIds) {
                            const currentRows = await manager.query(
                                `SELECT version_major, version_minor
                                 FROM products
                                 WHERE id = $1
                                   AND deleted_at IS NULL
                                 LIMIT 1`,
                                [productId],
                            );

                            if (!currentRows || currentRows.length === 0) {
                                continue;
                            }

                            const currentMajor = currentRows[0].version_major ?? 1;
                            const currentMinor = currentRows[0].version_minor ?? 0;
                            const nextMajor = upgradeMajor ? currentMajor + 1 : currentMajor;
                            const nextMinor = upgradeMajor ? 0 : currentMinor + 1;

                            await manager.query(
                                `UPDATE products
                                 SET version_major = $1,
                                     version_minor = $2,
                                     version_created_at = NOW(),
                                     updated_at = NOW()
                                 WHERE id = $3`,
                                [nextMajor, nextMinor, productId],
                            );
                        }
                    }

                    await this.storeApprovedCarrierExtractedDataWithManager(doc.clientInformationRecordId, extractedData, manager);

                    for (const productId of affectedProductIds) {
                        const versionRows = await manager.query(
                            `SELECT version_major, version_minor
                             FROM products
                             WHERE id = $1
                               AND deleted_at IS NULL
                             LIMIT 1`,
                            [productId],
                        );

                        const versionMajor = versionRows?.[0]?.version_major ?? 1;
                        const versionMinor = versionRows?.[0]?.version_minor ?? 0;

                        await this.trackProductVersionChanges(
                            productId,
                            versionMajor,
                            versionMinor,
                            manager,
                            oldByProductId.get(productId),
                            (doc as any).uploadedBy || undefined,
                            (doc as any).mlJobId || undefined,
                            versionComment,
                        );
                    }
                });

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



    private async storeApprovedCarrierExtractedDataWithManager(
        clientRecordId: string,
        extractedData: any,
        manager: any,
    ): Promise<void> {
        const productGroups = extractedData?.product_shipping_data;
        if (!productGroups || !Array.isArray(productGroups) || productGroups.length === 0) {
            return;
        }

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
    }

    /**
     * Store extracted data from ML pipeline into database tables
     */
    async storeExtractedData(
        extractedData: any,
        versionConfig?: {
            clientRecordId?: string;
            targetVersionMajor?: number;
            targetVersionMinor?: number;
            upgradeMajor?: boolean;
            isCreateNew?: boolean;
            userId?: string;
            comment?: string;
        },
        mlJobId?: string,
    ): Promise<void> {
        this.logger.log(`Storing extracted MPD data`);

        await this.productRepository.manager.transaction(async (manager) => {
            const organizationMap = new Map<string, string>();
            const processedProductIds: string[] = [];
            const processedOrganizationIds = new Set<string>();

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
                    const foundClientOrgId: string = clientOrgResult[0].id;
                    clientOrganizationId = foundClientOrgId;
                    processedOrganizationIds.add(foundClientOrgId);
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
                                processedOrganizationIds,
                                processedProductIds,
                                manager,
                                versionConfig,
                            );
                        }
                        continue;
                    }

                    await this.processVariant(
                        productOrEntry.product_name,
                        productOrEntry.alternate_name || null,
                        productOrEntry,
                        organizationMap,
                        processedOrganizationIds,
                        processedProductIds,
                        manager,
                        versionConfig,
                    );
                }
            }

            // Associate products with client information record
            if (versionConfig?.clientRecordId && processedProductIds.length > 0) {
                await this.associateProductsWithClientRecord(versionConfig.clientRecordId, processedProductIds, manager, versionConfig);
            } else if (clientOrganizationId && processedProductIds.length > 0) {
                // Fallback to organization-based lookup for non-versioned imports
                await this.associateProductsWithClientRecord(null, processedProductIds, manager, versionConfig, clientOrganizationId);
            }

            // Associate organizations with client information record
            const orgIdsToLink = Array.from(processedOrganizationIds);
            if (versionConfig?.clientRecordId && orgIdsToLink.length > 0) {
                await this.associateOrganizationsWithClientRecord(versionConfig.clientRecordId, orgIdsToLink, manager);
            } else if (clientOrganizationId && orgIdsToLink.length > 0) {
                await this.associateOrganizationsWithClientRecord(null, orgIdsToLink, manager, clientOrganizationId);
            }

            // Track version changes for all products that were versioned
            const versionInfo = (manager as any).__productVersionInfo as Record<string, {
                productId: string;
                versionMajor: number;
                versionMinor: number;
                productName: string;
                clientProductNumber: string | null;
                oldProductData?: any;
                comment?: string;
            }>;

            if (versionInfo && Object.keys(versionInfo).length > 0) {
                this.logger.log(`Tracking version changes for ${Object.keys(versionInfo).length} products`);

                for (const [productId, info] of Object.entries(versionInfo)) {
                    await this.trackProductVersionChanges(
                        productId,
                        info.versionMajor,
                        info.versionMinor,
                        manager,
                        info.oldProductData,
                        versionConfig?.userId,
                        mlJobId,
                        info.comment || versionConfig?.comment,
                    );
                }
            }

            this.logger.log(`Successfully stored all extracted MPD data`);
        });
    }

    private async processVariant(
        productBrandName: string,
        alternateName: string | null,
        variant: any,
        organizationMap: Map<string, string>,
        processedOrganizationIds: Set<string>,
        processedProductIds: string[],
        manager: any,
        versionConfig?: {
            clientRecordId?: string;
            targetVersionMajor?: number;
            targetVersionMinor?: number;
            upgradeMajor?: boolean;
            isCreateNew?: boolean;
            userId?: string;
            comment?: string;
        },
    ): Promise<void> {
        await this.processOrganizationsFromVariant(variant, organizationMap, processedOrganizationIds, manager);

        const productId = await this.processProductFromVariant(
            productBrandName,
            alternateName,
            variant,
            organizationMap,
            manager,
            versionConfig,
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
        processedOrganizationIds: Set<string>,
        manager: any,
    ): Promise<void> {
        const mahOrg = variant.mah || variant.din_npn_owner;
        if (mahOrg?.organization_name) {
            await this.processOrganization(
                mahOrg.organization_name,
                OrganizationType.MAH,
                mahOrg.address,
                organizationMap,
                processedOrganizationIds,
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
                            processedOrganizationIds,
                            manager,
                        );
                    } else if (typeof entry === 'string') {
                        await this.processOrganization(entry, orgField.type, null, organizationMap, processedOrganizationIds, manager);
                    }
                }
            } else if (fieldValue.organization_name) {
                await this.processOrganization(
                    fieldValue.organization_name,
                    orgField.type,
                    fieldValue.address,
                    organizationMap,
                    processedOrganizationIds,
                    manager,
                );
            }
            // Handle string format (fallback)
            else if (typeof fieldValue === 'string') {
                await this.processOrganization(fieldValue, orgField.type, null, organizationMap, processedOrganizationIds, manager);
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
        processedOrganizationIds: Set<string>,
        manager: any,
    ): Promise<void> {
        if (!orgName) {
            return;
        }

        const addressText = this.getOrganizationAddressText(address);
        const nameTypeKey = this.buildOrganizationNameTypeKey(orgName, orgType);
        if (organizationMap.has(nameTypeKey)) {
            organizationMap.set(orgName, organizationMap.get(nameTypeKey)!);
            return;
        }

        // First, try to find existing organization case-insensitively
        const normalizedName = orgName.trim();
        const existing = await manager.query(
            `SELECT id, organization_name, address, country
             FROM organizations
             WHERE deleted_at IS NULL
               AND organization_type = $2
               AND LOWER(organization_name) = LOWER($1)
             LIMIT 1`,
            [normalizedName, orgType],
        );
        let orgId: string;
        if (existing && existing.length > 0) {
            orgId = existing[0].id;

            if (addressText) {
                await manager.query(
                    `UPDATE organizations
                     SET address = $1,
                         country = COALESCE($2, country),
                         updated_at = NOW()
                     WHERE id = $3`,
                    [addressText, this.getOrganizationCountry(address), orgId],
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
                    addressText,
                    this.getOrganizationCountry(address),
                ],
            );
            orgId = result[0].id;
        }

        organizationMap.set(nameTypeKey, orgId);
        organizationMap.set(orgName, orgId);
        processedOrganizationIds.add(orgId);
    }

    private buildOrganizationNameTypeKey(orgName: string, orgType: OrganizationType): string {
        const nameKey = this.normalizeCompact(orgName);
        return `__org__:${nameKey}|${orgType}`;
    }

    private getOrganizationAddressText(address: any): string | null {
        if (!address) {
            return null;
        }
        if (typeof address === 'string') {
            return address.trim() || null;
        }
        const value = address.raw_full_address || address.street_address || address.address || null;
        return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
    }

    private getOrganizationCountry(address: any): string | null {
        if (!address || typeof address === 'string') {
            return null;
        }
        return address.country || null;
    }

    private normalizeCompact(value: string): string {
        return value
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '');
    }

    private async associateOrganizationsWithClientRecord(
        clientRecordId: string | null,
        organizationIds: string[],
        manager: any,
        clientOrganizationId?: string,
    ): Promise<void> {
        this.logger.log(`Associating ${organizationIds.length} organizations with client record`);

        let finalClientRecordId: string;
        if (clientRecordId) {
            finalClientRecordId = clientRecordId;
        } else if (clientOrganizationId) {
            const clientRecordResults = await manager.query(
                `SELECT DISTINCT cir.id
                 FROM client_information_records cir
                 INNER JOIN client_information_record_organizations ciro
                     ON cir.id = ciro.client_information_record_id
                 INNER JOIN organizations o
                     ON ciro.organization_id = o.id
                 WHERE ciro.organization_id = $1
                 AND o.organization_type = 'CLIENT'
                 AND cir.deleted_at IS NULL
                 ORDER BY cir.created_at DESC`,
                [clientOrganizationId],
            );

            if (!clientRecordResults || clientRecordResults.length === 0) {
                this.logger.warn(`No client_information_record found for organization ID: ${clientOrganizationId}`);
                return;
            }
            finalClientRecordId = clientRecordResults[0].id;
        } else {
            this.logger.warn('No client record ID or organization ID provided');
            return;
        }

        for (const organizationId of organizationIds) {
            const existingLink = await manager.query(
                `SELECT 1
                 FROM client_information_record_organizations
                 WHERE client_information_record_id = $1
                 AND organization_id = $2
                 LIMIT 1`,
                [finalClientRecordId, organizationId],
            );

            if (!existingLink || existingLink.length === 0) {
                await manager.query(
                    `INSERT INTO client_information_record_organizations
                     (client_information_record_id, organization_id)
                     VALUES ($1, $2)`,
                    [finalClientRecordId, organizationId],
                );
            }
        }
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
        versionConfig?: {
            clientRecordId?: string;
            targetVersionMajor?: number;
            targetVersionMinor?: number;
            upgradeMajor?: boolean;
            isCreateNew?: boolean;
            userId?: string;
            comment?: string;
        },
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
            // Check if user selected "Create New" but product already exists
            if (versionConfig?.isCreateNew && versionConfig?.userId) {
                this.logger.warn(`User selected "Create New" but product "${productBrandName}" already exists`);

                // Send notification to user about duplicate product
                try {
                    await this.notificationService.create({
                        userId: versionConfig.userId,
                        type: NotificationType.MPD_DUPLICATE_PRODUCT_ERROR,
                        category: NotificationCategory.DOCUMENT_WORKFLOW,
                        priority: NotificationPriority.HIGH,
                        title: 'Failed to Add Product',
                        message: `Failed to add product "${productBrandName}". This product already exists in the system.`,
                        metadata: {
                            productName: productBrandName,
                            existingProductId: existing[0].id,
                            existingVersion: `${existing[0].version_major}.${existing[0].version_minor}`,
                        },
                        actionUrl: `/mpd/products/${existing[0].id}`,
                        relatedEntityId: existing[0].id,
                        relatedEntityType: 'product',
                    });
                } catch (notificationError) {
                    this.logger.error(`Failed to send duplicate product notification: ${notificationError.message}`);
                }

                throw new ConflictException(`Product "${productBrandName}" already exists. Please select "Update Existing MPD" instead.`);
            }

            // Product exists - create new version
            const previousRecord = existing[0];
            const previousProductId = previousRecord.id;

            // Calculate next version based on versionConfig or default logic
            let nextVersionMajor: number;
            let nextVersionMinor: number;

            if (versionConfig?.targetVersionMajor !== undefined && versionConfig?.targetVersionMinor !== undefined) {
                // Use explicit target version from config
                nextVersionMajor = versionConfig.targetVersionMajor;
                nextVersionMinor = versionConfig.targetVersionMinor;
                this.logger.log(
                    `Using target version from config: ${nextVersionMajor}.${nextVersionMinor}`,
                );
            } else if (versionConfig?.upgradeMajor) {
                // Major upgrade: increment major, reset minor to 0
                nextVersionMajor = previousRecord.version_major + 1;
                nextVersionMinor = 0;
                this.logger.log(
                    `Major upgrade: ${previousRecord.version_major}.${previousRecord.version_minor} -> ${nextVersionMajor}.${nextVersionMinor}`,
                );
            } else {
                // Default: minor upgrade with 10-limit rule
                nextVersionMajor = previousRecord.version_major;
                nextVersionMinor = previousRecord.version_minor + 1;


                this.logger.log(
                    `Minor upgrade: ${previousRecord.version_major}.${previousRecord.version_minor} -> ${nextVersionMajor}.${nextVersionMinor}`,
                );
            }

            const nextVersionString = `${nextVersionMajor}.${nextVersionMinor}`;

            this.logger.log(
                `Product exists: ${productBrandName}. Updating to version ${nextVersionString}`,
            );

            // Fetch ALL old data BEFORE updating (for change tracking)
            const oldProductData = await this.fetchCompleteProductData(previousProductId, manager);

            // Update existing product record with new version data (keep same ID)
            await manager.query(
                `UPDATE products SET
                    product_name = $1,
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
                    version_major = $25,
                    version_minor = $26,
                    version_created_at = NOW(),
                    updated_at = NOW()
                 WHERE id = $27`,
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
                    nextVersionMajor,
                    nextVersionMinor,
                    previousProductId,
                ],
            );

            // Keep using the same product ID
            productId = previousProductId;

            // Store version info for later change tracking
            (manager as any).__productVersionInfo = (manager as any).__productVersionInfo || {};
            (manager as any).__productVersionInfo[productId] = {
                productId,
                versionMajor: nextVersionMajor,
                versionMinor: nextVersionMinor,
                productName: productBrandName,
                clientProductNumber: variant.product_number || null,
                oldProductData,
                comment: versionConfig?.comment,
            };

            this.logger.log(`Updated product to version ${nextVersionString} for product ${productId}: ${productBrandName}`);
        } else {
            // New product - check if there are deleted records to continue versioning from
            let initialVersionMajor = 1;
            let initialVersionMinor = 0;

            // Check for deleted products with the same name to continue versioning
            const deletedProducts = await manager.query(
                `SELECT version_major, version_minor
                 FROM products
                 WHERE client_product_number = $1
                 AND deleted_at IS NOT NULL
                 ORDER BY version_major DESC, version_minor DESC
                 LIMIT 1`,
                [clientProductNumber],
            );

            if (deletedProducts && deletedProducts.length > 0) {
                // Found deleted product(s) - increment major version from highest deleted version
                const highestDeletedMajor = deletedProducts[0].version_major;
                initialVersionMajor = highestDeletedMajor + 1;
                initialVersionMinor = 0;
                this.logger.log(
                    `Found deleted product "${productBrandName}" with version ${highestDeletedMajor}.${deletedProducts[0].version_minor}. Starting new product at version ${initialVersionMajor}.${initialVersionMinor}`,
                );
            } else {
                this.logger.log(`No deleted products found for "${productBrandName}". Starting at version 1.0`);
            }

            const result = await manager.query(
                `INSERT INTO products (
                    product_name, alternate_name, client_product_number, product_item_code, mra_status, pics_status,
                    size, size_unit, dosage_form, din, npn, active_ingredients, dosage_strength, shelf_life_months, schedule,
                    labelled_storage_conditions, upc_gtin, mah_organization_id, batch_sizes, general_comments,
                    uic_description, uic_expiry, qc_gvp_responsible_for_pv, qc_regulatory_responsible_for_product_lifecycle,version_major, version_minor, version_created_at
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27)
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
                    initialVersionMajor,
                    initialVersionMinor,
                    new Date(),
                ],
            );
            productId = result[0].id;
            this.logger.log(`Created new product ${productId}: ${productBrandName} (version ${initialVersionMajor}.${initialVersionMinor})`);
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
             ORDER BY created_at ASC`,
            [productId, organizationId, roleType],
        );

        if (existing && existing.length > 0) {
            const keep = existing[0];
            const nextPrimary = existing.some((r: any) => !!r.is_primary_for_role) || isPrimary;

            const existingNotes = existing
                .map((r: any) => (typeof r.notes === 'string' ? r.notes.trim() : ''))
                .filter((n: string) => n.length > 0);

            let nextNotes: string | null = existingNotes.length > 0 ? existingNotes.join('; ') : null;
            if (notes) {
                const trimmed = String(notes).trim();
                if (trimmed.length > 0 && (!nextNotes || !nextNotes.toLowerCase().includes(trimmed.toLowerCase()))) {
                    nextNotes = nextNotes ? `${nextNotes}; ${trimmed}` : trimmed;
                }
            }

            await manager.query(
                `UPDATE product_organization_roles
                 SET is_primary_for_role = $1, notes = $2, updated_at = NOW()
                 WHERE id = $3`,
                [nextPrimary, nextNotes, keep.id],
            );

            if (existing.length > 1) {
                const duplicateIds = existing.slice(1).map((r: any) => r.id);
                await manager.query(
                    `UPDATE product_organization_roles
                     SET deleted_at = NOW(), updated_at = NOW()
                     WHERE id = ANY($1::uuid[])`,
                    [duplicateIds],
                );
            }
            return;
        }

        await manager.query(
            `INSERT INTO product_organization_roles
             (product_id, organization_id, role_type, is_primary_for_role, notes)
             SELECT $1, $2, $3, $4, $5
             WHERE NOT EXISTS (
                 SELECT 1 FROM product_organization_roles
                 WHERE product_id = $1 AND organization_id = $2 AND role_type = $3 AND deleted_at IS NULL
             )`,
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
     * Links products to a client record and handles version upgrades
     * If versionConfig is provided, updates product IDs in the junction table for version upgrades
     */
    private async associateProductsWithClientRecord(
        clientRecordId: string | null,
        productIds: string[],
        manager: any,
        versionConfig?: {
            clientRecordId?: string;
            targetVersionMajor?: number;
            targetVersionMinor?: number;
            upgradeMajor?: boolean;
        },
        clientOrganizationId?: string,
    ): Promise<void> {
        this.logger.log(`Associating ${productIds.length} products with client record`);

        // Determine which client record to use
        let finalClientRecordId: string;

        if (clientRecordId) {
            finalClientRecordId = clientRecordId;
            this.logger.log(`Using provided client_information_record ID: ${finalClientRecordId}`);
        } else if (clientOrganizationId) {
            const clientRecordResults = await manager.query(
                `SELECT DISTINCT cir.id
                 FROM client_information_records cir
                 INNER JOIN client_information_record_organizations ciro
                     ON cir.id = ciro.client_information_record_id
                 INNER JOIN organizations o
                     ON ciro.organization_id = o.id
                 WHERE ciro.organization_id = $1
                 AND o.organization_type = 'CLIENT'
                 AND cir.deleted_at IS NULL
                 ORDER BY cir.created_at DESC`,
                [clientOrganizationId],
            );

            if (!clientRecordResults || clientRecordResults.length === 0) {
                this.logger.warn(`No client_information_record found for organization ID: ${clientOrganizationId}`);
                return;
            }

            // Use the most recent client information record
            finalClientRecordId = clientRecordResults[0].id;
            this.logger.log(`Found client_information_record ID via organization: ${finalClientRecordId}`);
        } else {
            this.logger.warn('No client record ID or organization ID provided');
            return;
        }


        for (const productId of productIds) {

            if (versionConfig?.clientRecordId) {
                // Get the product to find its previous version
                const product = await manager.query(
                    `SELECT id, product_name, client_product_number, version_major, version_minor, previous_version_id
                     FROM products
                     WHERE id = $1`,
                    [productId],
                );

                if (product && product.length > 0) {
                    const currentProduct = product[0];

                    const oldProducts = await manager.query(
                        `SELECT id FROM products
                         WHERE id = $1`,
                        [currentProduct.previous_version_id],
                    );

                    if (oldProducts && oldProducts.length > 0) {
                        for (const oldProduct of oldProducts) {
                            await manager.query(
                                `UPDATE client_information_record_products
                                 SET product_id = $1
                                 WHERE client_information_record_id = $2
                                 AND product_id = $3`,
                                [productId, finalClientRecordId, oldProduct.id],
                            );
                            this.logger.log(
                                `Updated product association: replaced ${oldProduct.id} with ${productId} for client ${finalClientRecordId}`,
                            );
                        }
                    }
                }
            }

            // Check if new product is already associated
            const existingLink = await manager.query(
                `SELECT 1
                 FROM client_information_record_products
                 WHERE client_information_record_id = $1
                 AND product_id = $2
                 LIMIT 1`,
                [finalClientRecordId, productId],
            );

            if (!existingLink || existingLink.length === 0) {
                await manager.query(
                    `INSERT INTO client_information_record_products
                     (client_information_record_id, product_id)
                     VALUES ($1, $2)`,
                    [finalClientRecordId, productId],
                );
                this.logger.log(`Associated product ${productId} with client_information_record ${finalClientRecordId}`);
            } else {
                this.logger.log(
                    `Product ${productId} already associated with client_information_record ${finalClientRecordId}`,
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
                roleType: In(TESTER_ORGANIZATION_TYPES),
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


    private async fetchDocumentByMlJobId(mlJobId: string, manager: any): Promise<any> {
        const documents = await manager.query(
            `SELECT filename, storage_uri, created_at, document_title, document_version, document_number, document_type
             FROM (
                 SELECT filename, storage_uri, created_at, NULL as document_title, NULL as document_version, NULL as document_number, 'MPD' as document_type
                 FROM mpd_documents
                 WHERE ml_job_id = $1
                   AND deleted_at IS NULL
                 UNION ALL
                 SELECT filename, storage_uri, created_at, NULL as document_title, NULL as document_version, NULL as document_number, 'CARRIER' as document_type
                 FROM approved_carrier_documents
                 WHERE ml_job_id = $1
                   AND deleted_at IS NULL
                 UNION ALL
                 SELECT filename, storage_uri, created_at, document_title, document_version, document_number, 'FPS' as document_type
                 FROM finished_product_specification_documents
                 WHERE ml_job_id = $1
                   AND deleted_at IS NULL
             ) docs
             ORDER BY created_at DESC
             LIMIT 1`,
            [mlJobId],
        );

        if (documents && documents.length > 0) {
            return {
                filename: documents[0].filename,
                storageUri: documents[0].storage_uri,
                documentTitle: documents[0].document_title,
                documentVersion: documents[0].document_version,
                documentNumber: documents[0].document_number,
                documentType: documents[0].document_type,
            };
        }

        return null;
    }

    /**
     * Track version changes for a product that was updated in-place
     */
    private async trackProductVersionChanges(
        productId: string,
        versionMajor: number,
        versionMinor: number,
        manager: any,
        oldProductData?: any,
        userId?: string,
        mlJobId?: string,
        comment?: string,
    ): Promise<void> {
        this.logger.log(`Tracking changes for product version ${versionMajor}.${versionMinor}`);

        try {
            // Use provided old data (fetched BEFORE the update)
            if (!oldProductData) {
                this.logger.warn(`No old data provided for change tracking for product ${productId}`);
                return;
            }

            // Fetch document if ml_job_id is provided
            const newDocument = mlJobId ? await this.fetchDocumentByMlJobId(mlJobId, manager) : null;

            // Fetch new product data with all related entities (current state AFTER update)
            const newProductData = await this.fetchCompleteProductData(productId, manager);

            // Add document to newData
            newProductData.document = newDocument;

            oldProductData.document = { filename: undefined, storageUri: undefined };

            // Call versioning service to track changes
            await this.productVersioningService.trackChanges(
                productId,
                oldProductData,
                newProductData,
                versionMajor,
                versionMinor,
                userId || null, // userId - not available in ML callback context
                manager,
                comment,
            );

            this.logger.log(`Successfully tracked changes for product ${productId}`);
        } catch (error) {
            this.logger.error(`Failed to track version changes: ${error.message}`, error.stack);
            // Don't throw - we don't want to fail the entire import if change tracking fails
        }
    }


    /**
     * Fetch complete product data for version tracking
     * Returns data with snake_case fields matching database schema
     */
    private async fetchCompleteProductData(productId: string, manager: any): Promise<any> {
        // Fetch basic product data
        const productResult = await manager.query(
            `SELECT * FROM products WHERE id = $1`,
            [productId],
        );

        if (!productResult || productResult.length === 0) {
            return null;
        }

        const product = productResult[0];

        const orgRoles = await manager.query(
            `SELECT por.id, por.role_type, por.is_primary_for_role, por.notes,
                    o.organization_name as "organizationName"
             FROM product_organization_roles por
             LEFT JOIN organizations o ON por.organization_id = o.id
             WHERE por.product_id = $1`,
            [productId],
        );

        const testingRequirements = await manager.query(
            `SELECT ptr.id,
                    ptr.test_method,
                    ptr.test_description,
                    ptr.test_specifications,
                    ptr.test_revision,
                    ptr.is_identity,
                    ptr.is_confirmatory,
                    ptr.is_release,
                    ptr.is_full,
                    ptr.testing_organization_id,
                    o.organization_name as testing_organization_name,
                    ptr.test_validation,
                    ptr.test_validation_approval_date,
                    ptr.extraction_confidence,
                    ptr.extraction_notes,
                    ptr.last_extracted_at
             FROM product_testing_requirements ptr
             LEFT JOIN organizations o ON ptr.testing_organization_id = o.id
             WHERE ptr.product_id = $1
             AND ptr.status = 'Complete'
               AND ptr.deleted_at IS NULL`,
            [productId],
        );

        const specifications = await manager.query(
            `SELECT id, specification_type, document_number, revision, revision_date,
                    effective_date, description, related_spec_qty, is_master,
                    file_path_or_reference, is_current_version, regulatory_review_required
             FROM specifications 
             WHERE product_id = $1`,
            [productId],
        );

        const sampleRequirements = await manager.query(
            `SELECT id, package_size, qty_for_full_testing, qty_for_id_testing, qty_for_qc,
                    qty_for_retains_full, qty_for_packaging_id, qty_for_lab_testing, qty_for_retains_id, qty_for_retains_lab, note_for_testing, note_for_qc,
                    note_for_retains, note_for_other_samples, notes
             FROM product_sample_requirements
             WHERE product_id = $1`,
            [productId],
        );

        const packagingComponents = await manager.query(
            `SELECT id, component_type, component_number_code, revision, revision_date,
                    qa_review_date, description, upc_gtin, specification_id, is_current_version
             FROM packaging_components 
             WHERE product_id = $1`,
            [productId],
        );

        const batchRecords = await manager.query(
            `SELECT id, batch_number, manufacture_date, expiry_date, quantity, status,
                    released_date, release_notes, qc_officer_id
             FROM batch_records
             WHERE product_id = $1`,
            [productId],
        );

        const deviations = await manager.query(
            `SELECT id, deviation_number, description, reference_note, date_opened, date_closed,
                    status, impact, resolution
             FROM product_deviations
             WHERE product_id = $1`,
            [productId],
        );

        const changeControlForms = await manager.query(
            `SELECT id, ccf_number, description, status, date_opened, date_closed
             FROM change_control_forms
             WHERE product_id = $1`,
            [productId],
        );

        const preservatives = await manager.query(
            `SELECT id, name, concentration
             FROM product_preservatives
             WHERE product_id = $1`,
            [productId],
        );

        const processValidations = await manager.query(
            `SELECT id, protocol_number, report_number
             FROM product_process_validations
             WHERE product_id = $1
               AND deleted_at IS NULL`,
            [productId],
        );

        const approvedCarriers = await manager.query(
            `SELECT id,
                    direction,
                    controlled_temp_shipping_used,
                    container_or_vehicle_type,
                    temp_data_loggers_used,
                    heated_service_required,
                    transportation_provider_name,
                    logger_type,
                    notes
             FROM shipping_process_configs
             WHERE product_id = $1
               AND deleted_at IS NULL`,
            [productId],
        );

        return {
            ...product,
            productOrganizationRoles: orgRoles || [],
            testingRequirements: testingRequirements || [],
            sampleRequirements: sampleRequirements || [],
            specifications: specifications || [],
            packagingComponents: packagingComponents || [],
            batchRecords: batchRecords || [],
            deviations: deviations || [],
            changeControlForms: changeControlForms || [],
            preservatives: preservatives || [],
            processValidations: processValidations || [],
            approvedCarriers: approvedCarriers || [],
        };
    }

    /**
     * Convert camelCase object keys to snake_case
     * Used to match database field names for version tracking
     */
    private convertCamelToSnakeCase(obj: any): any {
        if (!obj || typeof obj !== 'object') {
            return obj;
        }

        const converted: any = {};

        for (const [key, value] of Object.entries(obj)) {
            // Convert camelCase to snake_case
            const snakeKey = key.replaceAll(/([A-Z])/g, '_$1').toLowerCase();
            converted[snakeKey] = value;
        }

        return converted;
    }
}

import { Injectable, NotFoundException, ConflictException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { ProductRepository, MpdDocumentsRepository } from '../repositories';
import {
    ProductEntity,
    ProductOrganizationRoleEntity,
    ProductTestingRequirementsEntity,
    ProductSampleRequirementsEntity,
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
import { EntityType, OrganizationType, SizeUnit } from '@qc/shared/enums';
import { OrganizationEntity } from '@qc/modules/organizations/entities';
import { ContactEntity, EntityContactEntity } from '@qc/modules/contacts/entities';
import { ProductVersioningService } from './product-versioning.service';
import { NotificationService } from '@qc/modules/notifications/services';
import { NotificationType, NotificationCategory, NotificationPriority } from '@qc/modules/notifications/enums';

@Injectable()
export class ProductService {
    private readonly logger = new Logger(ProductService.name);
    private readonly versionConfigCache = new Map<string, {
        clientRecordId?: string;
        targetVersionMajor?: number;
        targetVersionMinor?: number;
        upgradeMajor?: boolean;
        isCreateNew?: boolean;
    }>();

    constructor(
        private readonly productRepository: ProductRepository,
        private readonly organizationService: OrganizationService,
        private readonly mpdDocumentsRepository: MpdDocumentsRepository,
        private readonly s3Service: S3Service,
        private readonly mlPipelineService: MLPipelineService,
        private readonly productVersioningService: ProductVersioningService,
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
            const product = this.productRepository.create(data);
            return await this.productRepository.save(product);
        } catch (error) {
            // Handle unique constraint violation for product name
            if (error.code === '23505' && error.detail?.includes('product_name')) {
                throw new ConflictException(`Product with name "${data.productName}" already exists`);
            }
            throw error;
        }
    }

    /**
     * Retrieves a paginated list of all products.
     *
     * @param query - Pagination query parameters including page and limit
     * @returns Promise containing paginated product results with metadata
     */
    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ProductEntity>> {
        const { page = 1, limit = 10, search } = query;
        const offset = (page - 1) * limit;

        const queryBuilder = this.productRepository.createQueryBuilder('product');

        if (search && search.trim()) {
            const searchTerm = search.trim();
            queryBuilder.where(
                '(product.productName ILIKE :searchTerm OR product.alternateName ILIKE :searchTerm OR product.clientProductNumber ILIKE :searchTerm)',
                { searchTerm: `%${searchTerm}%` },
            );
        }

        queryBuilder.andWhere('product.deletedAt IS NULL');
        queryBuilder.orderBy('product.productName', 'ASC');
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

        return product;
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
        const { targetVersionMajor, targetVersionMinor, userId, ...productData } = data;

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
        return await this.productRepository.save(product);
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
        },
    ): Promise<ProductEntity> {
        const {
            targetVersionMajor,
            targetVersionMinor,
            userId,
            organizationRoles = [],
            testingRequirements = [],
            sampleRequirements = [],
            specifications = [],
            packagingComponents = [],
            batchRecords = [],
            deviations = [],
            changeControlForms = [],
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
                );
            }

            return updatedProduct;
        });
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
            let testingOrgId: string | undefined = this.isUuid(r.testingOrganizationId) ? r.testingOrganizationId : undefined;
            if (!testingOrgId && r.testingOrganizationDraft?.organization?.organizationName) {
                testingOrgId = await this.createOrganizationFromDraft(manager, r.testingOrganizationDraft);
            }

            const payload: any = {
                productId,
                testType: r.testType,
                isRequired: r.isRequired,
                frequency: r.frequency,
                testingOrganizationId: testingOrgId,
                uicRequired: r.uicRequired,
                uicExemptReason: r.uicExemptReason,
                uiCertExpiryDate: this.toDate(r.uiCertExpiryDate),
                certificateValidationDate: this.toDate(r.certificateValidationDate),
                exemptionNotes: r.exemptionNotes,
                comments: r.comments,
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
                qtyForTesting: r.qtyForTesting,
                qtyForIdTesting: r.qtyForIdTesting,
                qtyForQc: r.qtyForQc,
                qtyForRetains: r.qtyForRetains,
                qtyForOtherSamples: r.qtyForOtherSamples,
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

            // Cache version config for use in ML callback
            if (versionConfig && (versionConfig.clientRecordId || versionConfig.targetVersionMajor !== undefined || versionConfig.upgradeMajor !== undefined || versionConfig.isCreateNew)) {
                // Add userId to version config for notification purposes
                const configWithUserId = { ...versionConfig, userId };
                this.versionConfigCache.set(doc.id, configWithUserId);
                this.logger.log(`Cached version config for document ${doc.id}: ${JSON.stringify(configWithUserId)}`);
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
            await this.mpdDocumentsRepository.update(
                { id: documentId } as any,
                {
                    parseStatus: 'Failed',
                    mlJobStatus: payload.status,
                    mlProcessingCompletedAt: new Date(),
                    mlErrorMessage: payload.errorMessage || payload.rejectionReason || 'ML processing failed',
                } as any,
            );

            this.logger.error(`ML processing failed for MPD document ${documentId}: ${payload.errorMessage || payload.rejectionReason}`);
            return { status: 'failed', message: payload.errorMessage || payload.rejectionReason };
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

                // Retrieve cached version config if exists
                const versionConfig = this.versionConfigCache.get(documentId);
                if (versionConfig) {
                    this.logger.log(`Retrieved version config for document ${documentId}: ${JSON.stringify(versionConfig)}`);
                }


                const mlJobId = doc.mlJobId || payload.jobId;
                this.logger.log(`Using mlJobId for document tracking: ${mlJobId}`);
                await this.storeExtractedData(extractedData, versionConfig, mlJobId);

                // Clear cached version config after use
                if (versionConfig) {
                    this.versionConfigCache.delete(documentId);
                    this.logger.log(`Cleared version config cache for document ${documentId}`);
                }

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
                            type: isNewVersion ? NotificationType.MPD_VERSION_UPGRADE_SUCCESS : NotificationType.MPD_IMPORT_SUCCESS,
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
                    try {
                        await this.notificationService.create({
                            userId: (doc as any).uploadedBy,
                            type: NotificationType.MPD_IMPORT_FAILED,
                            category: NotificationCategory.DOCUMENT_WORKFLOW,
                            priority: NotificationPriority.HIGH,
                            title: 'MPD Import Failed',
                            message: `Failed to process Master Product Database document. Error: ${error.message}`,
                            metadata: {
                                documentId: documentId,
                                errorMessage: error.message,
                            },
                            relatedEntityId: documentId,
                            relatedEntityType: 'mpd_document',
                        });
                    } catch (notificationError) {
                        this.logger.error(`Failed to send failure notification: ${notificationError.message}`);
                    }
                }

                throw error;
            }
        }

        return { status: 'unknown' };
    }

    /**
     * Get an MPD document by ID
     */
    async getDocumentById(documentId: string) {
        return await this.mpdDocumentsRepository.findOne({ where: { id: documentId } as any });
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
        },
        mlJobId?: string,
    ): Promise<void> {
        this.logger.log(`Storing extracted MPD data`);

        await this.productRepository.manager.transaction(async (manager) => {
            const organizationMap = new Map<string, string>();
            const processedProductIds: string[] = [];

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
                for (const productBrand of extractedData.products) {
                    if (
                        !productBrand.product_name ||
                        !productBrand.variants ||
                        !Array.isArray(productBrand.variants)
                    ) {
                        continue;
                    }

                    for (const variant of productBrand.variants) {
                        await this.processOrganizationsFromVariant(variant, organizationMap, manager);

                        const productId = await this.processProductFromVariant(
                            productBrand.product_name,
                            productBrand.alternate_name,
                            variant,
                            organizationMap,
                            manager,
                            versionConfig,
                        );
                        if (productId) {
                            // Track processed product IDs for client record association
                            if (!processedProductIds.includes(productId)) {
                                processedProductIds.push(productId);
                            }

                            await this.processProductOrganizationRoles(variant, productId, organizationMap, manager);

                            if (variant.specifications) {
                                await this.processSpecifications(variant.specifications, productId, variant, manager);
                            }
                            if (variant.packaging_components && Array.isArray(variant.packaging_components)) {
                                await this.processPackagingComponents(variant.packaging_components, productId, manager);
                            }
                            if (variant.master_manufacturing_document_number) {
                                await this.processMasterManufacturingDocument(variant, productId, manager);
                            }
                            if (
                                variant.specifications &&
                                variant.specifications.tests &&
                                Array.isArray(variant.specifications.tests)
                            ) {
                                await this.processTestingRequirements(
                                    variant.specifications.tests,
                                    productId,
                                    organizationMap,
                                    manager,
                                );
                            }
                        }
                    }
                }
            }

            // Associate products with client information record
            if (versionConfig?.clientRecordId && processedProductIds.length > 0) {
                await this.associateProductsWithClientRecord(versionConfig.clientRecordId, processedProductIds, manager, versionConfig);
            } else if (clientOrganizationId && processedProductIds.length > 0) {
                // Fallback to organization-based lookup for non-versioned imports
                await this.associateProductsWithClientRecord(null, processedProductIds, manager, versionConfig, clientOrganizationId);
            }

            // Track version changes for all products that were versioned
            const versionInfo = (manager as any).__productVersionInfo as Record<string, {
                productId: string;
                versionMajor: number;
                versionMinor: number;
                productName: string;
                clientProductNumber: string | null;
                oldProductData?: any;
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
                        mlJobId
                    );
                }
            }

            this.logger.log(`Successfully stored all extracted MPD data`);
        });
    }

    /**
     * Helper: Process organizations from variant fields
     */
    private async processOrganizationsFromVariant(
        variant: any,
        organizationMap: Map<string, string>,
        manager: any,
    ): Promise<void> {
        if (variant.din_npn_owner?.organization_name) {
            await this.processOrganization(
                variant.din_npn_owner.organization_name,
                OrganizationType.MAH,
                variant.din_npn_owner.address,
                organizationMap,
                manager,
            );
        }

        const orgArrayFields = [
            { field: 'drug_substance_fabricator', type: OrganizationType.FABRICATOR },
            { field: 'fabricator', type: OrganizationType.FABRICATOR },
            { field: 'primary_packager', type: OrganizationType.PACKAGER_LABELER },
            { field: 'secondary_packager', type: OrganizationType.PACKAGER_LABELER },
            { field: 'labeller', type: OrganizationType.PACKAGER_LABELER },
            { field: 'release_tester', type: OrganizationType.TESTER },
            { field: 'additional_release_testing_labs', type: OrganizationType.TESTER },
            { field: 'stability_tester', type: OrganizationType.TESTER },
            { field: 'confirmatory_tester', type: OrganizationType.TESTER },
        ];

        for (const orgField of orgArrayFields) {
            const fieldValue = variant[orgField.field];
            if (!fieldValue) continue;

            if (Array.isArray(fieldValue)) {
                for (const assignedRole of fieldValue) {
                    if (assignedRole.organization?.organization_name) {
                        await this.processOrganization(
                            assignedRole.organization.organization_name,
                            orgField.type,
                            assignedRole.organization.address,
                            organizationMap,
                            manager,
                        );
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
        versionConfig?: {
            clientRecordId?: string;
            targetVersionMajor?: number;
            targetVersionMinor?: number;
            upgradeMajor?: boolean;
            isCreateNew?: boolean;
            userId?: string;
        },
    ): Promise<string | null> {
        if (!productBrandName) {
            return null;
        }

        const dinNpnOwnerName = variant.din_npn_owner?.organization_name || 'NA';
        const dinNpnOwnerId = dinNpnOwnerName ? organizationMap.get(dinNpnOwnerName) || null : null;

        // Extract size from package_quantity if available, otherwise fall back to variant.size
        let sizeValue: number | null = null;
        let sizeUnit: SizeUnit | null = null;

        if (variant.package_quantity?.value && variant.package_quantity?.unit) {
            sizeValue = variant.package_quantity.value;
            // Map the unit string to SizeUnit enum
            const unitLower = variant.package_quantity.unit.toLowerCase();
            if (unitLower.includes('vial')) {
                sizeUnit = SizeUnit.VIALS;
            } else if (unitLower.includes('tablet')) {
                sizeUnit = SizeUnit.TABLETS;
            } else if (unitLower.includes('capsule')) {
                sizeUnit = SizeUnit.CAPSULES;
            } else if (unitLower.includes('bottle')) {
                sizeUnit = SizeUnit.BOTTLES;
            } else if (unitLower.includes('carton') || unitLower.includes('pack') || unitLower.includes('box')) {
                sizeUnit = SizeUnit.BOXES;
            }
        } else {
            // Fallback to parsing variant.size
            const parsed = this.parseSizeAndUnit(variant.size);
            sizeValue = parsed.sizeValue;
            sizeUnit = parsed.sizeUnit;
        }

        // Check if product with same name and client_product_number exists
        let existing = await manager.query(
            `SELECT id, version_major, version_minor, product_name, client_product_number, mah_organization_id 
             FROM products 
             WHERE LOWER(product_name) = LOWER($1) 
             AND deleted_at IS NULL 
             LIMIT 1`,
            [productBrandName],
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
                `UPDATE products 
                 SET product_name = $1,
                     alternate_name = $2,
                     client_product_number = $3,
                     size = $4,
                     size_unit = $5,
                     dosage_form = $6,
                     din = $7,
                     npn = $8,
                     active_ingredients = $9,
                     dosage_strength = $10,
                     shelf_life_months = $11,
                     schedule = $12,
                     labelled_storage_conditions = $13,
                     mah_organization_id = $14,
                     batch_sizes = $15,
                     general_comments = $16,
                     version_major = $17,
                     version_minor = $18,
                     version_created_at = NOW(),
                     updated_at = NOW()
                 WHERE id = $19`,
                [
                    productBrandName,
                    alternateName || null,
                    variant.product_number || null,
                    sizeValue,
                    sizeUnit,
                    this.getDosageFormEnum(variant.dosage_form || ''),
                    variant.din || null,
                    variant.npn || null,
                    variant.active_ingredient || null,
                    variant.dosage_strength || null,
                    variant.shelf_life_months || null,
                    this.getScheduleEnum(variant.schedule || 'NA'),
                    variant.storage_conditions || null,
                    dinNpnOwnerId,
                    variant.batch_size || null,
                    variant.comments || null,
                    nextVersionMajor,
                    nextVersionMinor,
                    previousProductId, // Keep same ID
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
                 WHERE LOWER(product_name) = LOWER($1)
                 AND deleted_at IS NOT NULL
                 ORDER BY version_major DESC, version_minor DESC
                 LIMIT 1`,
                [productBrandName],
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
                    product_name, alternate_name, client_product_number, size, size_unit, dosage_form,
                    din, npn, active_ingredients, dosage_strength, shelf_life_months, schedule, labelled_storage_conditions,
                    mah_organization_id, batch_sizes, general_comments,
                    version_major, version_minor, version_created_at
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, NOW())
                RETURNING id`,
                [
                    productBrandName,
                    alternateName || null,
                    variant.product_number || null,
                    sizeValue,
                    sizeUnit,
                    this.getDosageFormEnum(variant.dosage_form || ''),
                    variant.din || null,
                    variant.npn || null,
                    variant.active_ingredient || null,
                    variant.dosage_strength || null,
                    variant.shelf_life_months || null,
                    this.getScheduleEnum(variant.schedule || 'NA'),
                    variant.storage_conditions || null,
                    dinNpnOwnerId,
                    variant.batch_size || null,
                    variant.comments || null,
                    initialVersionMajor,
                    initialVersionMinor,
                ],
            );
            productId = result[0].id;
            this.logger.log(`Created new product ${productId}: ${productBrandName} (version ${initialVersionMajor}.${initialVersionMinor})`);
        }

        return productId;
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
        const roleMappings = [
            { field: 'drug_substance_fabricator', type: OrganizationType.FABRICATOR },
            { field: 'fabricator', type: OrganizationType.FABRICATOR },
            { field: 'primary_packager', type: OrganizationType.PACKAGER_LABELER, isPrimaryDefault: true },
            { field: 'secondary_packager', type: OrganizationType.PACKAGER_LABELER },
            { field: 'labeller', type: OrganizationType.PACKAGER_LABELER },
            { field: 'release_tester', type: OrganizationType.TESTER, isPrimaryDefault: true },
            { field: 'stability_tester', type: OrganizationType.TESTER },
            { field: 'confirmatory_tester', type: OrganizationType.TESTER },
            { field: 'additional_release_testing_labs', type: OrganizationType.TESTER },
        ];

        for (const mapping of roleMappings) {
            const fieldValue = variant[mapping.field];
            if (!fieldValue) continue;

            if (Array.isArray(fieldValue)) {
                for (const assignedRole of fieldValue) {
                    const orgName = assignedRole.organization?.organization_name;
                    if (orgName) {
                        const orgId = organizationMap.get(orgName);
                        if (orgId) {
                            const isPrimary =
                                !assignedRole.is_alternate &&
                                (mapping.isPrimaryDefault ||
                                    assignedRole.task_descriptor?.toLowerCase().includes('primary'));
                            await this.upsertProductOrganizationRole(
                                manager,
                                productId,
                                orgId,
                                mapping.type,
                                isPrimary,
                                assignedRole.task_descriptor || null,
                            );
                        }
                    }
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
            if (!component.component_type || !component.item_code_and_revision) {
                continue;
            }

            // Parse item_code_and_revision to extract component_number_code and revision
            // Format: "10180-02, 65519801" or "EMCA004501, 0306"
            const parts = component.item_code_and_revision.split(',').map((p: string) => p.trim());
            const componentNumberCode = parts[0] || component.item_code_and_revision;
            const revision = parts[1] || null;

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
        if (variant.finished_product_specification_and_revision) {
            const specParts = this.parseSpecificationString(variant.finished_product_specification_and_revision);
            const specType = 'Finished Product Specification';
            const docNumber = specParts.documentNumber || 'NA';
            const revision = specParts.revision || null;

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
                        specParts.effectiveDate || null,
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
                        specParts.effectiveDate || null,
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

        if (
            variant.confirmatory_finished_product_specification_and_revision &&
            variant.confirmatory_finished_product_specification_and_revision !==
            variant.finished_product_specification_and_revision
        ) {
            const specParts = this.parseSpecificationString(
                variant.confirmatory_finished_product_specification_and_revision,
            );
            const specType = 'Confirmatory Finished Product Specification';
            const docNumber = specParts.documentNumber || 'NA';
            const revision = specParts.revision || null;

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
                    [specParts.effectiveDate || null, 'Confirmatory specification', false, true, existing[0].id],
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
                        specParts.effectiveDate || null,
                        'Confirmatory specification',
                        false,
                        true,
                    ],
                );
                this.logger.log(`Created specification for product ${productId}: ${specType}`);
            }
        }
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
            if (!test.test_name) {
                continue;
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
                 AND test_type = $2
                 AND is_required = $3
                 AND (comments = $4 OR (comments IS NULL AND $4 IS NULL))
                 AND deleted_at IS NULL
                 LIMIT 1`,
                [productId, test.test_name, true, comments],
            );

            if (existing && existing.length > 0) {
                await manager.query(
                    `UPDATE product_testing_requirements
                     SET is_required = $1,
                         testing_organization_id = COALESCE($2, testing_organization_id),
                         updated_at = NOW()
                     WHERE id = $3`,
                    [true, testerOrgId, existing[0].id],
                );
                this.logger.log(`Updated testing requirement for product ${productId}: ${test.test_name}`);
            } else {
                await manager.query(
                    `INSERT INTO product_testing_requirements (
                        product_id, test_type, is_required, testing_organization_id, comments
                    )
                    VALUES ($1, $2, $3, $4, $5)`,
                    [
                        productId,
                        test.test_name,
                        true, // is_required
                        testerOrgId,
                        comments,
                    ],
                );
                this.logger.log(`Created testing requirement for product ${productId}: ${test.test_name}`);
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

    /**
     * Helper: Parse size string to extract numeric value and unit
     * Examples: "3.2mL" -> { sizeValue: 3, sizeUnit: 'ML' }
     *           "50mL vial" -> { sizeValue: 50, sizeUnit: 'ML' }
     */
    private parseSizeAndUnit(sizeString: string | null | undefined): {
        sizeValue: number | null;
        sizeUnit: SizeUnit | null;
    } {
        if (!sizeString || typeof sizeString !== 'string') {
            return { sizeValue: null, sizeUnit: null };
        }

        const sizeLower = sizeString.toLowerCase();

        // Extract numeric value (first number found)
        const numericMatch = sizeLower.match(/(\d+\.?\d*)/);
        const sizeValue = numericMatch ? parseInt(numericMatch[1]) : null;

        // Extract unit based on keywords
        let sizeUnit: SizeUnit | null = null;

        if (sizeLower.includes('ml') || sizeLower.includes('milliliter')) {
            sizeUnit = SizeUnit.ML;
        } else if (sizeLower.includes('l') && !sizeLower.includes('ml')) {
            sizeUnit = SizeUnit.L;
        } else if (sizeLower.includes('kg') || sizeLower.includes('kilogram')) {
            sizeUnit = SizeUnit.KG;
        } else if (sizeLower.includes('g') && !sizeLower.includes('kg') && !sizeLower.includes('mg')) {
            sizeUnit = SizeUnit.G;
        } else if (sizeLower.includes('mg') || sizeLower.includes('milligram')) {
            sizeUnit = SizeUnit.MG;
        } else if (sizeLower.includes('vial')) {
            sizeUnit = SizeUnit.VIALS;
        } else if (sizeLower.includes('tablet')) {
            sizeUnit = SizeUnit.TABLETS;
        } else if (sizeLower.includes('capsule')) {
            sizeUnit = SizeUnit.CAPSULES;
        } else if (sizeLower.includes('bottle')) {
            sizeUnit = SizeUnit.BOTTLES;
        } else if (sizeLower.includes('carton') || sizeLower.includes('pack')) {
            sizeUnit = SizeUnit.BOXES;
        }

        return { sizeValue, sizeUnit };
    }

    /**
     * Helper: Parse specification string to extract document number, revision, and date
     * Example: "00005419 ver. 13" -> { documentNumber: "00005419", revision: "13" }
     */
    private parseSpecificationString(specString: string): {
        documentNumber: string | null;
        revision: string | null;
        effectiveDate: Date | null;
    } {
        if (!specString || typeof specString !== 'string') {
            return { documentNumber: null, revision: null, effectiveDate: null };
        }

        // Extract document number (usually alphanumeric at start)
        const docMatch = specString.match(/^([A-Z0-9\-_]+(?:\s+[A-Z0-9\-_]+)*)/i);
        const documentNumber = docMatch ? docMatch[1].trim() : null;

        // Extract revision (ver., v., rev., version, etc.)
        const revMatch = specString.match(/(?:ver\.?|v\.?|rev\.?|version)\s*(\d+(?:\.\d+)?(?:\s*variant\s*\d+)?)/i);
        const revision = revMatch ? revMatch[1].trim() : null;

        // Extract date (various formats)
        let effectiveDate: Date | null = null;
        const dateMatch = specString.match(/(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{4}[-/]\d{1,2}[-/]\d{1,2})/);
        if (dateMatch) {
            try {
                effectiveDate = new Date(dateMatch[1]);
                if (isNaN(effectiveDate.getTime())) {
                    effectiveDate = null;
                }
            } catch {
                effectiveDate = null;
            }
        }

        return { documentNumber, revision, effectiveDate };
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
     * Helper: Process master manufacturing document information
     * Stores in general_comments or could create a specification entry
     */
    private async processMasterManufacturingDocument(variant: any, productId: string, manager: any): Promise<void> {
        const docInfo: string[] = [];
        if (variant.master_manufacturing_document_number) {
            docInfo.push(`Master Mfg Doc: ${variant.master_manufacturing_document_number}`);
        }
        if (variant.master_manufacturing_document_revision) {
            docInfo.push(`Rev: ${variant.master_manufacturing_document_revision}`);
        }
        if (variant.effective_date) {
            docInfo.push(`Effective: ${variant.effective_date}`);
        }

        if (docInfo.length > 0) {
            const newComment = docInfo.join(' | ');

            // Check if this comment already exists to avoid duplicates
            const existing = await manager.query(`SELECT general_comments FROM products WHERE id = $1`, [productId]);

            const currentComments = existing[0]?.general_comments || '';

            // Only append if not already present
            if (!currentComments.includes(newComment)) {
                await manager.query(
                    `UPDATE products
                    SET general_comments = COALESCE(general_comments || E'\n\n', '') || $1
                    WHERE id = $2`,
                    [newComment, productId],
                );
                this.logger.log(`Added master manufacturing document info for product ${productId}`);
            } else {
                this.logger.log(`Skipped duplicate master manufacturing document info for product ${productId}`);
            }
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


    private async fetchDocumentByMlJobId(mlJobId: string, manager: any): Promise<any> {
        const documents = await manager.query(
            `SELECT filename, storage_uri
             FROM mpd_documents
             WHERE ml_job_id = $1
               AND deleted_at IS NULL
               AND ml_job_status = 'PENDING'
             LIMIT 1`,
            [mlJobId],
        );

        if (documents && documents.length > 0) {
            return {
                filename: documents[0].filename,
                storageUri: documents[0].storage_uri,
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
            `SELECT ptr.id, ptr.test_type, ptr.is_required, ptr.frequency, ptr.testing_organization_id, ptr.uic_required, 
                    ptr.uic_exempt_reason, ptr.ui_cert_expiry_date, ptr.certificate_validation_date,
                    ptr.exemption_notes, ptr.comments,
                    o.organization_name as testing_organization_name
             FROM product_testing_requirements ptr
             LEFT JOIN organizations o ON ptr.testing_organization_id = o.id
             WHERE ptr.product_id = $1`,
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
            `SELECT id, package_size, qty_for_testing, qty_for_id_testing, qty_for_qc,
                    qty_for_retains, qty_for_other_samples, note_for_testing, note_for_qc,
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

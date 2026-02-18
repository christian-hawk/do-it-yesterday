import { Injectable, NotFoundException, ConflictException, BadRequestException, Logger } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { DataSource } from 'typeorm';
import {
    ClientInformationRecordRepository,
    ClientInformationRecordGeneralOverviewRepository,
    ClientInformationRecordLicensableActivityRepository,
    ClientInformationRecordProductStorageRepository,
    CirDocumentsRepository,
} from '../repositories';
import { ClientInformationRecordEntity, ChangeCategory, ClientInformationRecordDocumentApprovalEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { ProductService } from '@qc/modules/products/services';
import { OrganizationService } from '@qc/modules/organizations/services';
import { EntityContactService, ContactService } from '@qc/modules/contacts';
import { EntityType, GeneralOverviewType, ActivityType, StorageType, UserRole, OrganizationType, ServicesProvidedType } from '@qc/shared/enums';
import { S3Service } from '@qc/modules/common/services';
import { MLPipelineService } from '@qc/modules/shipments/services/ml-pipeline.service';
import { CirVersioningService } from './cir-versioning.service';
import { NotificationService } from '@qc/modules/notifications/services';
import { NotificationType, NotificationCategory, NotificationPriority } from '@qc/modules/notifications/enums';
import { v4 as uuid } from 'uuid';
import {
    RecallProcessConfigService,
    DispositionProcessConfigService,
    ComplaintsProcessConfigService,
    PvProcessConfigService,
    TempExcursionPostReleaseConfigService,
    ReturnsProcessConfigService,
    DestructionProcessConfigService,
    HcLotReleaseConfigService,
    MedicalDeviceReleaseConfigService,
    MandatoryProblemReportingConfigService,
    ShippingProcessConfigService,
} from './index';
import { WarehouseDetailsService } from '@qc/modules/warehouses/services';

interface CreateClientInformationRecordData
    extends Omit<
        Partial<ClientInformationRecordEntity>,
        'generalOverview' | 'licensableActivities' | 'productStorageConfigs'
    > {
    generalOverview?: GeneralOverviewType[];
    licensableActivities?: ActivityType[];
    productStorageConfigs?: StorageType[];
    clientQualityManualContactIds?: string[];
}

interface UpdateClientInformationRecordData
    extends Omit<
        Partial<ClientInformationRecordEntity>,
        'generalOverview' | 'licensableActivities' | 'productStorageConfigs'
    > {
    generalOverview?: GeneralOverviewType[];
    licensableActivities?: ActivityType[];
    productStorageConfigs?: StorageType[];
    clientQualityManualContactIds?: string[];
}

@Injectable()
export class ClientInformationRecordService {
    private readonly logger = new Logger(ClientInformationRecordService.name);


    constructor(
        private readonly clientInformationRecordRepository: ClientInformationRecordRepository,
        private readonly generalOverviewRepository: ClientInformationRecordGeneralOverviewRepository,
        private readonly licensableActivityRepository: ClientInformationRecordLicensableActivityRepository,
        private readonly productStorageRepository: ClientInformationRecordProductStorageRepository,
        private readonly productService: ProductService,
        private readonly organizationService: OrganizationService,
        private readonly entityContactService: EntityContactService,
        private readonly contactService: ContactService,
        private readonly cirDocumentsRepository: CirDocumentsRepository,
        private readonly s3Service: S3Service,
        private readonly mlPipelineService: MLPipelineService,
        private readonly cirVersioningService: CirVersioningService,
        private readonly notificationService: NotificationService,
        private readonly dataSource: DataSource,
        private readonly moduleRef: ModuleRef,
    ) { }

    /**
     * Creates a new client information record.
     *
     * @param data - Partial client information record entity data to create the record
     * @returns Promise containing the newly created client information record entity
     */
    async create(data: CreateClientInformationRecordData): Promise<ClientInformationRecordEntity> {
        const { generalOverview, licensableActivities, productStorageConfigs, clientQualityManualContactIds, ...clientRecordData } = data;

        const clientRecord = this.clientInformationRecordRepository.create(clientRecordData);

        const savedClientRecord = await this.clientInformationRecordRepository.save(clientRecord);

        if (generalOverview && generalOverview.length > 0) {
            await this.saveGeneralOverview(savedClientRecord.id, generalOverview);
        }

        if (licensableActivities && licensableActivities.length > 0) {
            await this.saveLicensableActivities(savedClientRecord.id, licensableActivities);
        }

        if (productStorageConfigs && productStorageConfigs.length > 0) {
            await this.saveProductStorageConfigs(savedClientRecord.id, productStorageConfigs);
        }

        if (clientQualityManualContactIds && clientQualityManualContactIds.length > 0) {
            await this.saveClientQualityManualContacts(savedClientRecord.id, clientQualityManualContactIds);
        }

        return await this.findOne(savedClientRecord.id);
    }

    /**
     * Retrieves a paginated list of all client information records.
     * Includes related licensable activities and document approvals in the results.
     *
     * @param page - Page number for pagination (defaults to 1)
     * @param limit - Number of records per page (defaults to 10)
     * @param documentNumber - Optional filter by document number
     * @param userId - Optional user ID to filter by user access
     * @param userRole - Optional user role to determine access level
     * @returns Promise containing paginated client information record results with metadata
     */
    async findAll(
        page = 1,
        limit = 10,
        documentNumber?: string,
        userId?: string,
        userRole?: UserRole,
    ): Promise<PaginatedResult<ClientInformationRecordEntity>> {
        const offset = (page - 1) * limit;

        const queryOptions: any = {
            orderBy: { field: 'createdAt', direction: 'DESC' },
            limit,
            offset,
            relations: ['licensableActivities', 'generalOverview', 'documentApprovals', 'productStorageConfigs'],
            withDeleted: false,
        };

        // Apply document number filter if provided
        if (documentNumber) {
            queryOptions.where = { documentNumber };
        }

        // If userId is provided and user doesn't have full access, filter by user access
        if (userId && userRole && !this.hasFullAccess(userRole)) {
            // For users without full access, we need to use a custom query
            const [items, totalCount] = await this.findClientsWithUserAccess(offset, limit, documentNumber, userId);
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

        const [items, totalCount] = await this.clientInformationRecordRepository.findAndCountExtended(queryOptions);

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
     * Retrieves a single client information record by its ID.
     * Includes related licensable activities and document approvals.
     * Optionally includes related data from other modules based on include parameter.
     *
     * @param id - The unique identifier of the client information record to retrieve
     * @param include - Comma-separated list of related data to include (products, organizations, contacts)
     * @returns Promise containing the client information record entity with relations
     * @throws {NotFoundException} When client information record with the specified ID is not found
     */
    async findOne(id: string): Promise<ClientInformationRecordEntity> {
        const relations = [
            'licensableActivities',
            'generalOverview',
            'documentApprovals',
            'productStorageConfigs',
            'regulatoryDetails',
        ];

        const clientRecord = await this.clientInformationRecordRepository.findOneExtended({
            where: { id },
            relations,
        });

        if (!clientRecord) {
            throw new NotFoundException(`Client information record with ID "${id}" not found`);
        }

        return clientRecord;
    }

    /**
     * Updates an existing client information record with new data.
     *
     * @param id - The unique identifier of the client information record to update
     * @param data - Partial client information record entity data to update
     * @returns Promise containing the updated client information record entity
     * @throws {NotFoundException} When client information record with the specified ID is not found
     */
    async update(id: string, data: UpdateClientInformationRecordData, userId?: string, versionUpgrade?: any): Promise<ClientInformationRecordEntity> {
        const { generalOverview, licensableActivities, productStorageConfigs, clientQualityManualContactIds, ...clientRecordData } = data;

        const clientRecord = await this.findOne(id);

        // Store old data for version tracking (before any changes)
        let oldDataForTracking: any = null;
        if (versionUpgrade && versionUpgrade.upgradeMajor !== undefined && userId) {
            // Fetch full record with relations to get array data
            const oldRecord = await this.findOne(id);
            oldDataForTracking = {
                ...oldRecord,
                generalOverview: oldRecord.generalOverview || [],
                licensableActivities: oldRecord.licensableActivities || [],
                productStorageConfigs: oldRecord.productStorageConfigs || [],
            };
        }

        if (clientRecordData.documentNumber && clientRecordData.documentNumber !== clientRecord.documentNumber) {
            const exists = await this.isDuplicateDocumentNumber(clientRecordData.documentNumber, id);
            if (exists) {
                throw new ConflictException(`Document number "${clientRecordData.documentNumber}" already exists`);
            }
        }

        if (versionUpgrade && versionUpgrade.upgradeMajor !== undefined) {

            // Calculate next version
            const nextVersion = this.cirVersioningService.calculateNextVersion(
                {
                    versionMajor: clientRecord.versionMajor,
                    versionMinor: clientRecord.versionMinor,
                    versionString: clientRecord.versionString,
                },
                versionUpgrade.upgradeMajor,
            );

            // Update version fields
            clientRecord.versionMajor = nextVersion.versionMajor;
            clientRecord.versionMinor = nextVersion.versionMinor;
        }

        Object.assign(clientRecord, clientRecordData);
        await this.clientInformationRecordRepository.save(clientRecord);


        if (generalOverview !== undefined) {
            await this.updateGeneralOverview(id, generalOverview);
        }

        if (licensableActivities !== undefined) {
            await this.updateLicensableActivities(id, licensableActivities);
        }

        if (productStorageConfigs !== undefined) {
            await this.updateProductStorageConfigs(id, productStorageConfigs);
        }

        if (clientQualityManualContactIds !== undefined) {
            await this.updateClientQualityManualContacts(id, clientQualityManualContactIds);
        }

        const updatedClientRecord = await this.findOne(id);

        if (versionUpgrade && versionUpgrade.upgradeMajor !== undefined && userId && oldDataForTracking) {
            const changes: any[] = [];


            this.cirVersioningService.trackBasicInfoChanges(
                changes,
                oldDataForTracking,
                updatedClientRecord,
                id,
                updatedClientRecord.versionMajor,
                updatedClientRecord.versionMinor,
                userId,
            );


            const oldGeneralOverview = this.normalizeOldArrayData(oldDataForTracking.generalOverview, 'overviewType');
            const newGeneralOverview = this.normalizeNewArrayData(generalOverview, updatedClientRecord.generalOverview, 'overviewType');
            await this.trackArrayPropertyChanges(
                changes,
                oldGeneralOverview,
                newGeneralOverview,
                'generalOverview',
                'General Overview',
                ChangeCategory.GENERAL_OVERVIEW,
                id,
                updatedClientRecord.versionMajor,
                updatedClientRecord.versionMinor,
                userId,
            );

            const oldLicensableActivities = this.normalizeOldArrayData(oldDataForTracking.licensableActivities, 'activityType');
            const newLicensableActivities = this.normalizeNewArrayData(licensableActivities, updatedClientRecord.licensableActivities, 'activityType');
            await this.trackArrayPropertyChanges(
                changes,
                oldLicensableActivities,
                newLicensableActivities,
                'licensableActivities',
                'Licensable Activities',
                ChangeCategory.LICENSABLE_ACTIVITIES,
                id,
                updatedClientRecord.versionMajor,
                updatedClientRecord.versionMinor,
                userId,
            );

            const oldProductStorageConfigs = this.normalizeOldArrayData(oldDataForTracking.productStorageConfigs, 'storageType');
            const newProductStorageConfigs = this.normalizeNewArrayData(productStorageConfigs, updatedClientRecord.productStorageConfigs, 'storageType');
            await this.trackArrayPropertyChanges(
                changes,
                oldProductStorageConfigs,
                newProductStorageConfigs,
                'productStorageConfigs',
                'Product Storage',
                ChangeCategory.PRODUCT_STORAGE,
                id,
                updatedClientRecord.versionMajor,
                updatedClientRecord.versionMinor,
                userId,
            );

            if (changes.length > 0) {
                await this.clientInformationRecordRepository.manager.save('cir_version_changes', changes);

                await this.cirVersioningService.logVersionUpdateAudit(
                    userId,
                    id,
                    updatedClientRecord.versionMajor,
                    updatedClientRecord.versionMinor,
                    changes,
                );
            }
        }

        return await this.findOne(id);
    }


    /**
     * Removes a client information record from the database using soft deletion.
     *
     * @param id - The unique identifier of the client information record to remove
     * @returns Promise that resolves when the client information record is soft deleted
     * @throws {NotFoundException} When client information record with the specified ID is not found
     */
    async remove(id: string): Promise<void> {
        const clientRecord = await this.findOne(id);
        await this.clientInformationRecordRepository.delete(id);
    }

    /**
     * Associates a product with a client information record.
     *
     * @param clientRecordId - The unique identifier of the client information record
     * @param productId - The unique identifier of the product to associate
     * @returns Promise that resolves when the association is created
     * @throws {NotFoundException} When client information record or product is not found
     */
    async addProduct(clientRecordId: string, productId: string): Promise<void> {
        const clientRecord = await this.clientInformationRecordRepository.findOneExtended({
            where: { id: clientRecordId },
            relations: ['products'],
        });

        if (!clientRecord) {
            throw new NotFoundException(`Client information record with ID "${clientRecordId}" not found`);
        }

        const product = await this.productService.findOne(productId);
        if (!product) {
            throw new NotFoundException(`Product with ID "${productId}" not found`);
        }

        if (!clientRecord.products.some((p) => p.id === productId || p.productName === product.productName)) {
            clientRecord.products.push(product);
            await this.clientInformationRecordRepository.save(clientRecord);
        }
    }

    /**
     * Removes a product association from a client information record.
     *
     * @param clientRecordId - The unique identifier of the client information record
     * @param productId - The unique identifier of the product to remove
     * @returns Promise that resolves when the association is removed
     * @throws {NotFoundException} When client information record is not found
     */
    async removeProduct(clientRecordId: string, productId: string): Promise<void> {
        const clientRecord = await this.clientInformationRecordRepository.findOneExtended({
            where: { id: clientRecordId },
            relations: ['products'],
        });

        if (!clientRecord) {
            throw new NotFoundException(`Client information record with ID "${clientRecordId}" not found`);
        }

        clientRecord.products = clientRecord.products.filter((p) => p.id !== productId);
        await this.clientInformationRecordRepository.save(clientRecord);
    }

    /**
     * Associates an organization with a client information record.
     *
     * @param clientRecordId - The unique identifier of the client information record
     * @param organizationId - The unique identifier of the organization to associate
     * @returns Promise that resolves when the association is created
     * @throws {NotFoundException} When client information record or organization is not found
     */
    async addOrganization(clientRecordId: string, organizationId: string): Promise<void> {
        const clientRecord = await this.clientInformationRecordRepository.findOneExtended({
            where: { id: clientRecordId },
            relations: ['organizations'],
        });

        if (!clientRecord) {
            throw new NotFoundException(`Client information record with ID "${clientRecordId}" not found`);
        }

        const organization = await this.organizationService.findOne(organizationId);
        if (!organization) {
            throw new NotFoundException(`Organization with ID "${organizationId}" not found`);
        }

        if (!clientRecord.organizations.some((o) => o.id === organizationId)) {
            clientRecord.organizations.push(organization);
            await this.clientInformationRecordRepository.save(clientRecord);
        }
    }

    /**
     * Removes an organization association from a client information record.
     *
     * @param clientRecordId - The unique identifier of the client information record
     * @param organizationId - The unique identifier of the organization to remove
     * @returns Promise that resolves when the association is removed
     * @throws {NotFoundException} When client information record is not found
     */
    async removeOrganization(clientRecordId: string, organizationId: string): Promise<void> {
        const clientRecord = await this.clientInformationRecordRepository.findOneExtended({
            where: { id: clientRecordId },
            relations: ['organizations'],
        });

        if (!clientRecord) {
            throw new NotFoundException(`Client information record with ID "${clientRecordId}" not found`);
        }

        clientRecord.organizations = clientRecord.organizations.filter((o) => o.id !== organizationId);
        await this.clientInformationRecordRepository.save(clientRecord);
    }

    async getProducts(clientRecordId: string): Promise<any[]> {
        const clientRecord = await this.clientInformationRecordRepository.findOneExtended({
            where: { id: clientRecordId },
            relations: ['products'],
        });

        if (!clientRecord) {
            throw new NotFoundException(`Client information record with ID "${clientRecordId}" not found`);
        }

        return clientRecord.products || [];
    }

    async getClientRecordsByProductId(productId: string): Promise<ClientInformationRecordEntity[]> {
        const rows = await this.clientInformationRecordRepository
            .createQueryBuilder('record')
            .leftJoin('record.products', 'product')
            .where('record.deletedAt IS NULL')
            .andWhere('product.id = :productId', { productId })
            .getMany();

        return Array.isArray(rows) ? rows : [];
    }

    async getOrganizations(clientRecordId: string): Promise<any[]> {
        const clientRecord = await this.clientInformationRecordRepository.findOneExtended({
            where: { id: clientRecordId },
            relations: ['organizations'],
        });

        if (!clientRecord) {
            throw new NotFoundException(`Client information record with ID "${clientRecordId}" not found`);
        }

        const organizations = clientRecord.organizations || [];

        // Load contacts for each organization
        const organizationsWithContacts = await Promise.all(
            organizations.map(async (org) => {
                const contacts = await this.entityContactService.getContactsByEntityIdAndType(
                    org.id,
                    EntityType.ORGANIZATION,
                );
                return {
                    ...org,
                    contacts,
                };
            }),
        );

        return organizationsWithContacts;
    }

    async getContacts(clientRecordId: string): Promise<any[]> {
        const clientRecord = await this.findOne(clientRecordId);
        return await this.entityContactService.getContactsByEntityIdAndType(clientRecordId, EntityType.CLIENT_RECORD);
    }

    private async saveGeneralOverview(clientRecordId: string, overviewTypes: GeneralOverviewType[]): Promise<void> {
        const overviewEntities = overviewTypes.map((type) =>
            this.generalOverviewRepository.create({
                clientInformationRecordId: clientRecordId,
                overviewType: type,
                isSelected: true,
            }),
        );

        await this.generalOverviewRepository.save(overviewEntities);
    }

    private async saveLicensableActivities(clientRecordId: string, activities: ActivityType[]): Promise<void> {
        const activityEntities = activities.map((activity) =>
            this.licensableActivityRepository.create({
                clientInformationRecordId: clientRecordId,
                activityType: activity,
                isSelected: true,
            }),
        );

        await this.licensableActivityRepository.save(activityEntities);
    }

    private async updateGeneralOverview(clientRecordId: string, overviewTypes: GeneralOverviewType[]): Promise<void> {
        await this.generalOverviewRepository
            .createQueryBuilder()
            .delete()
            .where('client_information_record_id = :clientRecordId', { clientRecordId })
            .execute();

        if (overviewTypes.length > 0) {
            await this.saveGeneralOverview(clientRecordId, overviewTypes);
        }
    }

    private async updateLicensableActivities(clientRecordId: string, activities: ActivityType[]): Promise<void> {
        await this.licensableActivityRepository
            .createQueryBuilder()
            .delete()
            .where('client_information_record_id = :clientRecordId', { clientRecordId })
            .execute();

        if (activities.length > 0) {
            await this.saveLicensableActivities(clientRecordId, activities);
        }
    }

    private async saveProductStorageConfigs(clientRecordId: string, storageTypes: StorageType[]): Promise<void> {
        const storageEntities = storageTypes.map((type) =>
            this.productStorageRepository.create({
                clientInformationRecordId: clientRecordId,
                storageType: type,
                isSelected: true,
            }),
        );

        await this.productStorageRepository.save(storageEntities);
    }

    private async updateProductStorageConfigs(clientRecordId: string, storageTypes: StorageType[]): Promise<void> {
        // Use createQueryBuilder to avoid soft delete issues (ProductStorage entity doesn't have deletedAt)
        await this.productStorageRepository
            .createQueryBuilder()
            .delete()
            .where('client_information_record_id = :clientRecordId', { clientRecordId })
            .execute();

        if (storageTypes.length > 0) {
            const storageConfigs = storageTypes.map((type) =>
                this.productStorageRepository.create({
                    clientInformationRecordId: clientRecordId,
                    storageType: type,
                    isSelected: true, // Add isSelected field
                }),
            );
            await this.productStorageRepository.save(storageConfigs);
        }
    }

    async getStatistics(): Promise<any> {
        const [totalRecords, totalProducts, totalOrganizations, totalContacts] = await Promise.all([
            this.clientInformationRecordRepository.count(),
            this.productService['productRepository'].count(),
            this.organizationService['organizationRepository'].count(),
            this.entityContactService['entityContactRepository'].count(),
        ]);

        const recentActivity = await this.getRecentActivity();

        return {
            overview: {
                totalRecords,
                totalProducts,
                totalOrganizations,
                totalContacts,
            },
            recentActivity,
        };
    }

    private async getRecentActivity(): Promise<any[]> {
        const recentRecords = await this.clientInformationRecordRepository.find({
            order: { updatedAt: 'DESC' },
            take: 5,
        });

        return recentRecords.map((record) => ({
            type: 'Client Information Record Updated',
            clientName: record.clientName,
            timestamp: record.updatedAt,
            documentNumber: record.documentNumber,
        }));
    }

    /**
     * Checks if a user has access to a specific client information record
     *
     * @param userId - The user ID to check access for
     * @param clientId - The client information record ID to check access to
     * @param userRole - Optional user role to determine access level
     * @returns Promise<boolean> - True if the user has access to the client
     */
    async hasUserAccess(userId: string, clientId: string, userRole?: UserRole): Promise<boolean> {
        // System Admins and QC Officers have access to all clients
        if (userRole && this.hasFullAccess(userRole)) {
            return true;
        }

        try {
            // Check if the user has access through the junction table
            const count = await this.clientInformationRecordRepository.manager
                .createQueryBuilder()
                .select('1')
                .from('user_client_access', 'uca')
                .leftJoin('client_information_records', 'record', 'record.id = uca.client_information_record_id')
                .where('uca.user_id = :userId', { userId })
                .andWhere('uca.client_information_record_id = :clientId', { clientId })
                .andWhere('record.deleted_at IS NULL')
                .getCount();

            if (count > 0) return true;

            // Also check if user has access through shipment assignments
            const assignedCount = await this.clientInformationRecordRepository.manager.query(
                `SELECT 1 FROM shipment_assignees sa
                 JOIN shipments s ON s.id = sa.shipment_id
                 WHERE sa.user_id = $1
                 AND s.customer = $2
                 AND s.deleted_at IS NULL
                 LIMIT 1`,
                [userId, clientId],
            );

            return assignedCount.length > 0;
        } catch {
            // If there's an error (e.g., record doesn't exist), return false
            return false;
        }
    }

    /**
     * Grants access to a client information record for a user
     *
     * @param userId - The user ID to grant access to
     * @param clientId - The client information record ID to grant access to
     * @returns Promise<void>
     */
    async grantUserAccess(userId: string, clientId: string): Promise<void> {
        try {
            console.log(`Attempting to grant access for userId: ${userId}, clientId: ${clientId}`);

            // Check if client exists
            const client = await this.findOne(clientId);
            console.log(`Client found: ${client ? 'Yes' : 'No'}`);

            // Check if user exists
            const user = await this.clientInformationRecordRepository.manager
                .getRepository('UserEntity')
                .findOne({ where: { id: userId } });
            console.log(`User found: ${user ? 'Yes' : 'No'}`);

            if (!user) {
                throw new NotFoundException(`User with ID ${userId} not found`);
            }

            // Prevent granting access to System Admins and QC Officers as they already have full access
            if (user.role === 'System Administrator' || user.role === 'Quality Control Officer') {
                console.log(`Skipping access grant for ${user.role} - they already have full access`);
                return; // Skip granting access as they already have it through their role
            }

            // Check if access already exists
            const existingAccess = await this.clientInformationRecordRepository.manager
                .createQueryBuilder()
                .from('user_client_access', 'uca')
                .where('uca.user_id = :userId', { userId })
                .andWhere('uca.client_information_record_id = :clientId', { clientId })
                .getRawOne();

            if (existingAccess) {
                console.log('Access already exists, skipping...');
                return; // Access already exists
            }

            // Grant access using raw query since relation builder might have issues
            await this.clientInformationRecordRepository.manager
                .createQueryBuilder()
                .insert()
                .into('user_client_access')
                .values({
                    user_id: userId,
                    client_information_record_id: clientId,
                })
                .execute();

            console.log('Access granted successfully');
        } catch (error) {
            console.error('Error in grantUserAccess:', error);
            if (error instanceof NotFoundException) {
                throw error;
            }
            throw new NotFoundException('Client record or user not found');
        }
    }

    /**
     * Revokes access to a client information record for a user
     *
     * @param userId - The user ID to revoke access from
     * @param clientId - The client information record ID to revoke access from
     * @returns Promise<void>
     */
    async revokeUserAccess(userId: string, clientId: string): Promise<void> {
        try {
            console.log(`Attempting to revoke access for userId: ${userId}, clientId: ${clientId}`);

            // Check if client exists
            const client = await this.findOne(clientId);
            console.log(`Client found: ${client ? 'Yes' : 'No'}`);

            // Check if user exists
            const user = await this.clientInformationRecordRepository.manager
                .getRepository('UserEntity')
                .findOne({ where: { id: userId } });
            console.log(`User found: ${user ? 'Yes' : 'No'}`);

            if (!user) {
                throw new NotFoundException(`User with ID ${userId} not found`);
            }

            // Check if access exists
            const existingAccess = await this.clientInformationRecordRepository.manager
                .createQueryBuilder()
                .from('user_client_access', 'uca')
                .where('uca.user_id = :userId', { userId })
                .andWhere('uca.client_information_record_id = :clientId', { clientId })
                .getRawOne();

            if (!existingAccess) {
                console.log('Access does not exist, nothing to revoke');
                throw new NotFoundException('Access relationship not found');
            }

            // Revoke access using direct DELETE query
            const result = await this.clientInformationRecordRepository.manager
                .createQueryBuilder()
                .delete()
                .from('user_client_access')
                .where('user_id = :userId', { userId })
                .andWhere('client_information_record_id = :clientId', { clientId })
                .execute();

            console.log(`Access revoked successfully, deleted ${result.affected} rows`);

            if (result.affected === 0) {
                throw new NotFoundException('Access relationship not found');
            }
        } catch (error) {
            console.error('Error in revokeUserAccess:', error);
            if (error instanceof NotFoundException) {
                throw error;
            }
            throw new NotFoundException('Client record not found');
        }
    }

    /**
     * Finds clients that a user has access to with pagination
     *
     * @param offset - Offset for pagination
     * @param limit - Limit for pagination
     * @param documentNumber - Optional document number filter
     * @param userId - User ID to filter by
     * @returns Promise containing array of clients and total count
     */
    private async findClientsWithUserAccess(
        offset: number,
        limit: number,
        documentNumber?: string,
        userId?: string,
    ): Promise<[ClientInformationRecordEntity[], number]> {
        // Get client IDs from explicit user_client_access grants
        const accessQuery = this.clientInformationRecordRepository.manager
            .createQueryBuilder()
            .select('uca.client_information_record_id')
            .from('user_client_access', 'uca')
            .where('uca.user_id = :userId', { userId });

        const clientIds = await accessQuery.getRawMany();
        const clientIdSet = new Set(
            clientIds.map((item: any) => item.uca_client_information_record_id as string),
        );

        // Also get client IDs from shipment assignments (for Disposition Consultants)
        const assignedClients = await this.clientInformationRecordRepository.manager.query(
            `SELECT DISTINCT s.customer
             FROM shipment_assignees sa
             JOIN shipments s ON s.id = sa.shipment_id
             WHERE sa.user_id = $1
             AND s.customer IS NOT NULL
             AND s.deleted_at IS NULL`,
            [userId],
        );
        for (const row of assignedClients) {
            clientIdSet.add(row.customer as string);
        }

        const clientIdList = Array.from(clientIdSet);

        if (clientIdList.length === 0) {
            return [[], 0];
        }

        // Now get the actual client records with relations
        const queryBuilder = this.clientInformationRecordRepository
            .createQueryBuilder('record')
            .leftJoinAndSelect('record.licensableActivities', 'licensableActivities')
            .leftJoinAndSelect('record.generalOverview', 'generalOverview')
            .leftJoinAndSelect('record.documentApprovals', 'documentApprovals')
            .leftJoinAndSelect('record.productStorageConfigs', 'productStorageConfigs')
            .where('record.deletedAt IS NULL')
            .andWhere('record.id IN (:...clientIds)', { clientIds: clientIdList })
            .orderBy('record.createdAt', 'DESC')
            .skip(offset)
            .take(limit);

        if (documentNumber) {
            queryBuilder.andWhere('record.documentNumber = :documentNumber', { documentNumber });
        }

        return await queryBuilder.getManyAndCount();
    }

    /**
     * Checks if a user role has full access to all clients
     *
     * @param userRole - The user role to check
     * @returns boolean - True if the role has full access
     */
    private hasFullAccess(userRole: UserRole): boolean {
        return userRole === UserRole.SYSTEM_ADMIN || userRole === UserRole.QC_OFFICER;
    }

    /**
     * Checks if a document number is already in use by a non-deleted record
     *
     * @param documentNumber - The document number to check
     * @param excludeId - Optional ID to exclude from the check (used during updates)
     * @returns Promise<boolean> - True if the document number is a duplicate
     */
    private async isDuplicateDocumentNumber(documentNumber: string, excludeId?: string): Promise<boolean> {
        const query = this.clientInformationRecordRepository
            .createQueryBuilder('record')
            .where('record.documentNumber = :documentNumber', { documentNumber })
            .andWhere('record.deletedAt IS NULL');

        if (excludeId) {
            query.andWhere('record.id != :excludeId', { excludeId });
        }

        const count = await query.getCount();
        return count > 0;
    }

    async getAccessControlList(): Promise<any[]> {
        try {
            const query = this.clientInformationRecordRepository.manager
                .createQueryBuilder()
                .select([
                    'uca.user_id as "userId"',
                    'uca.client_information_record_id as "clientId"',
                    'u.email as "userName"',
                    'u.email as "userEmail"',
                    'u.role as "userRole"',
                    'cir.client_name as "clientName"',
                    'cir.document_number as "clientDocumentNumber"',
                    'uca.created_at as "grantedAt"',
                ])
                .from('user_client_access', 'uca')
                .leftJoin('users', 'u', 'u.id = uca.user_id')
                .leftJoin('client_information_records', 'cir', 'cir.id = uca.client_information_record_id')
                .where('u.deleted_at IS NULL')
                .andWhere('cir.deleted_at IS NULL')
                .andWhere('u.role NOT IN (:...adminRoles)', {
                    adminRoles: ['System Administrator', 'Quality Control Officer'],
                })
                .orderBy('uca.created_at', 'DESC');

            const results = await query.getRawMany();

            return results.map((row, index) => ({
                id: `${row.userId}-${row.clientId}`,
                userId: row.userId,
                clientId: row.clientId,
                userName: row.userName || row.userEmail || 'Unknown User',
                userEmail: row.userEmail,
                userRole: row.userRole,
                clientName: row.clientName,
                clientDocumentNumber: row.clientDocumentNumber,
                grantedAt: row.grantedAt,
            }));
        } catch (error) {
            console.error('Error in getAccessControlList:', error);
            throw error;
        }
    }

    /**
     * Process and store CIR document - upload to S3 and send to ML pipeline
     * If clientRecordId is not provided, a new UUID will be generated and the client record
     * will be created when the ML pipeline returns the extracted data
     */
    async processAndStoreDocument(
        clientRecordId: string | undefined,
        file: Express.Multer.File | undefined,
        userId?: string,
        versionConfig?: {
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

        // Create document record first (without client_information_record_id - will be set after extraction)
        // Use document ID as the unique identifier until client record is created
        const doc = await this.cirDocumentsRepository.save({
            clientInformationRecordId: clientRecordId || null, // Only set if provided, otherwise null
            uploadedBy: userId || null, // Track who uploaded the document
            type: 'ClientInformationRecord',
            filename: file.originalname,
            mimeType: file.mimetype,
            storageUri: null, // Will be updated after S3 upload
            uploadedAt: new Date(),
            parseStatus: 'Pending',
        } as any);

        try {
            const { storageUri, sha256 } = await this.s3Service.uploadDocument({
                type: 'cir',
                file,
                clientRecordId: doc.id,
                documentId: doc.id,
            });

            await this.cirDocumentsRepository.update(
                { id: doc.id } as any,
                {
                    storageUri,
                    sha256,
                } as any,
            );

            this.logger.log(`CIR document uploaded to S3: ${doc.id}, URI: ${storageUri}`);

            // Send to ML pipeline for processing
            // Use document ID in callback URL - client record will be created during callback
            const callbackUrl = `${this.mlPipelineService['backendUrl']}/api/v1/client-information-records/documents/${doc.id}/ml-callback`;

            const mlResponse = await this.mlPipelineService.processDocument({
                documentId: doc.id,
                storageUri,
                documentType: 'ClientInformationRecord',
                callbackUrl,
            });

            await this.cirDocumentsRepository.update(
                { id: doc.id } as any,
                {
                    parseStatus: 'Parsing',
                    mlJobId: mlResponse.jobId,
                    mlJobStatus: 'PENDING',
                    mlProcessingStartedAt: new Date(),
                } as any,
            );

            this.logger.log(`CIR document sent to ML pipeline: ${doc.id}, Job ID: ${mlResponse.jobId}`);

            // Store version configuration in the document record for stateless retrieval during callback
            if (versionConfig) {
                await this.cirDocumentsRepository.update({ id: doc.id } as any, { versionConfig } as any);
                this.logger.log(`Persisted version config for document ${doc.id}: ${JSON.stringify(versionConfig)}`);
            }

            return {
                documentId: doc.id,
                clientRecordId: clientRecordId || null,
                documentType: 'ClientInformationRecord',
                status: 'processing',
                mlJobId: mlResponse.jobId,
                message: 'Document uploaded and sent to ML pipeline for processing',
            };
        } catch (error) {
            // If upload or ML submission fails, mark document as failed
            await this.cirDocumentsRepository.update({ id: doc.id } as any, { parseStatus: 'Failed' } as any);

            this.logger.error(`Failed to process CIR document ${doc.id}: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Handle ML pipeline callback with parsed results
     */
    async handleMLCallback(documentId: string, payload: any): Promise<any> {
        this.logger.log(`Received ML callback for CIR document ${documentId}: ${JSON.stringify(payload)}`);

        const doc = await this.cirDocumentsRepository.findOne({ where: { id: documentId } as any });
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
                    `Duplicate failure callback ignored for CIR document ${documentId} (status=${payload.status})`,
                );
                return {
                    status: 'failed',
                    message: (doc as any).mlErrorMessage || extractedErrorMessage,
                };
            }

            await this.cirDocumentsRepository.update(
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
                    title: `Document processing ${payload.status === 'REJECTED' ? 'rejected' : 'failed'} (CIR)`,
                    message: `${doc.filename} • ${extractedErrorMessage}`,
                    actionUrl: '/clients/records',
                    metadata: { entityType: 'CIR', documentId, mlJobId: doc.mlJobId, status: payload.status },
                });
            }

            this.logger.error(`ML processing failed for CIR document ${documentId}: ${extractedErrorMessage}`);
            return { status: 'failed', message: extractedErrorMessage };
        }

        // Handle COMPLETED status
        if (payload.status === 'COMPLETED') {

            try {
                const jobStatus = (doc as any).mlJobStatus;
                const alreadyCompletedOnce =
                    jobStatus === 'COMPLETED' || jobStatus === 'FAILED' || jobStatus === 'REJECTED' ||
                    (doc as any).parseStatus === 'Parsed' || (doc as any).parseStatus === 'Failed' ||
                    !!(doc as any).parsedAt;

                if (alreadyCompletedOnce) {
                    this.logger.warn(`Duplicate completed callback ignored for CIR document ${documentId}`);
                    return {
                        status: 'success',
                        confidence: (doc as any).confidence ? (doc as any).confidence * 100 : undefined,
                    };
                }
                // Download extracted data from S3
                if (!payload.resultUrl) {
                    throw new Error('Missing resultUrl in callback payload');
                }

                this.logger.log(`Downloading extracted data from: ${payload.resultUrl}`);
                const extractedData = await this.s3Service.downloadJson(payload.resultUrl);

                let finalClientRecordId = (doc as any).clientInformationRecordId;

                if (!finalClientRecordId) {
                    // Generate new UUID for client record
                    finalClientRecordId = uuid();
                    this.logger.log(`Creating new client information record with ID: ${finalClientRecordId}`);
                } else {
                    this.logger.log(`Using existing client information record ID: ${finalClientRecordId}`);
                }

                // Retrieve persisted version config from document
                const versionConfig = (doc as any).versionConfig;
                if (versionConfig) {
                    this.logger.log(`Retrieved version config from document ${documentId}: ${JSON.stringify(versionConfig)}`);
                }

                const actualClientRecordId = await this.storeExtractedData(finalClientRecordId, extractedData, (doc as any).uploadedBy, versionConfig, (doc as any).mlJobId);


                // Update document with client_information_record_id and mark as parsed
                const confidenceDecimal = payload.confidence ? payload.confidence / 100 : null;
                await this.cirDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        clientInformationRecordId: actualClientRecordId,
                        parsedAt: new Date(),
                        parseStatus: 'Parsed',
                        confidence: confidenceDecimal,
                        mlJobStatus: 'COMPLETED',
                        mlProcessingCompletedAt: new Date(),
                        mlValidationStatus: payload.validationResult?.validation_status || null,
                    } as any,
                );

                this.logger.log(`Successfully processed ML callback for CIR document ${documentId}, linked to client record ${actualClientRecordId}`);

                // Send success notification to the user who uploaded the document
                if ((doc as any).uploadedBy) {
                    try {
                        // Fetch the client record to get document number and version info
                        const clientRecord = await this.clientInformationRecordRepository.findOne({
                            where: { id: actualClientRecordId } as any,
                        });

                        if (clientRecord) {
                            const isNewVersion = versionConfig && (versionConfig.targetVersionMajor || versionConfig.upgradeMajor);

                            await this.notificationService.create({
                                userId: (doc as any).uploadedBy,
                                type: NotificationType.DOCUMENT_PROCESSING_COMPLETED,
                                category: NotificationCategory.DOCUMENT_WORKFLOW,
                                priority: NotificationPriority.NORMAL,
                                title: isNewVersion ? 'CIR Version Upgrade Successful' : 'CIR Import Successful',
                                message: isNewVersion
                                    ? `Client Information Record "${clientRecord.documentNumber}" has been successfully upgraded to version ${clientRecord.versionString}.`
                                    : `Client Information Record "${clientRecord.documentNumber}" (${clientRecord.clientName}) has been successfully imported as version ${clientRecord.versionString}.`,
                                metadata: {
                                    documentNumber: clientRecord.documentNumber,
                                    clientRecordId: actualClientRecordId,
                                    version: clientRecord.versionString,
                                    versionMajor: clientRecord.versionMajor,
                                    versionMinor: clientRecord.versionMinor,
                                    confidence: payload.confidence,
                                },
                                actionUrl: `/clients/records/${actualClientRecordId}`,
                                relatedEntityId: actualClientRecordId,
                                relatedEntityType: 'client_information_record',
                            });
                        }
                    } catch (notificationError) {
                        this.logger.error(`Failed to send success notification: ${notificationError.message}`);
                    }
                }

                return {
                    status: 'success',
                    clientRecordId: actualClientRecordId,
                    confidence: payload.confidence,
                };
            } catch (error) {
                this.logger.error(`Failed to process ML callback for document ${documentId}: ${error.message}`, error.stack);

                // Update document status to failed
                await this.cirDocumentsRepository.update(
                    { id: documentId } as any,
                    {
                        parseStatus: 'Failed',
                        mlJobStatus: 'FAILED',
                        mlProcessingCompletedAt: new Date(),
                        mlErrorMessage: error.message,
                    } as any,
                );

                // Send failure notification to the user who uploaded the document
                if ((doc as any).uploadedBy) {
                    try {
                        await this.notificationService.create({
                            userId: (doc as any).uploadedBy,
                            type: NotificationType.DOCUMENT_PROCESSING_FAILED,
                            category: NotificationCategory.DOCUMENT_WORKFLOW,
                            priority: NotificationPriority.HIGH,
                            title: 'CIR Import Failed',
                            message: `Failed to process Client Information Record document. Error: ${error.message}`,
                            metadata: {
                                documentId: documentId,
                                errorMessage: error.message,
                            },
                            relatedEntityId: documentId,
                            relatedEntityType: 'cir_document',
                        });
                    } catch (notificationError) {
                        this.logger.error(`Failed to send failure notification: ${notificationError.message}`);
                    }
                }

                throw error;
            }
        }
    }

    /**
    * Get a CIR document by ID
    */
    async getDocumentById(documentId: string) {
        return await this.cirDocumentsRepository.findOne({ where: { id: documentId } as any });
    }

    /**
     * Store extracted data from ML pipeline into database tables
     * This is a complex method that processes the extracted data and stores it across multiple tables
     */
    async storeExtractedData(
        clientRecordId: string,
        extractedData: any,
        userId?: string, // Optional user ID for versioning
        versionConfig?: {
            targetVersionMajor?: number;
            targetVersionMinor?: number;
            upgradeMajor?: boolean;
            comment?: string;
        },
        mlJobId?: string, // ML job ID for document tracking
    ): Promise<string> {
        this.logger.log(`Storing extracted data for client record ${clientRecordId}`);

        let actualClientRecordId = clientRecordId;

        // Use transaction to ensure data integrity
        try {
            await this.clientInformationRecordRepository.manager.transaction(async (manager) => {
                const organizationMap = new Map<string, string>();
                const productMap = new Map<string, string>();
                const contactMap = new Map<string, string>();

                // Step 1: Update Client Information Record and get client organization ID
                let clientOrgId: string | null = null;
                if (extractedData.client_information_record) {
                    this.logger.log(`Updating client record ${clientRecordId}`);
                    const result = await this.updateClientRecord(
                        clientRecordId,
                        extractedData.client_information_record,
                        manager,
                        contactMap,
                        userId, // Pass userId for versioning
                        versionConfig, // Pass version config
                        mlJobId
                    );
                    clientOrgId = result.clientOrgId;
                    actualClientRecordId = result.finalClientRecordId;
                }

                // Step 2: Process Organizations
                if (extractedData.organizations && Array.isArray(extractedData.organizations)) {
                    for (const org of extractedData.organizations) {
                        const orgId = await this.processOrganization(org, manager);
                        if (orgId) {
                            const orgType = org.organization_type || OrganizationType.CLIENT;
                            organizationMap.set(this.buildOrganizationTypeNameKey(org.organization_name, orgType), orgId);
                            organizationMap.set(this.buildOrganizationNameKey(org.organization_name), orgId);
                            const existingCirOrgLink = await manager.query(
                                `SELECT 1 FROM client_information_record_organizations
                                 WHERE client_information_record_id = $1 AND organization_id = $2
                                 LIMIT 1`,
                                [actualClientRecordId, orgId],
                            );
                            if (!existingCirOrgLink || existingCirOrgLink.length === 0) {
                                await manager.query(
                                    `INSERT INTO client_information_record_organizations (client_information_record_id, organization_id)
                                     VALUES ($1, $2)`,
                                    [actualClientRecordId, orgId],
                                );
                            }
                            // }

                            // Process contacts for this organization
                            if (org.contacts && Array.isArray(org.contacts)) {
                                for (const contact of org.contacts) {
                                    const contactId = await this.processContact(contact, manager);
                                    if (contactId) {
                                        // Link contact to organization
                                        const contactKey = `${contact.full_name}_${contact.email}`;
                                        contactMap.set(contactKey, contactId);

                                        // Find or create entity contact relationship (unique by contact_id, entity_id, role_description, entity_type)
                                        const existingRel = await manager.query(
                                            `SELECT id FROM entity_contacts
                                         WHERE entity_id = $1 AND entity_type = $2 AND contact_id = $3 AND COALESCE(role_description, '') = COALESCE($4, '')
                                         AND deleted_at IS NULL
                                         LIMIT 1`,
                                            [orgId, EntityType.ORGANIZATION, contactId, contact.role_description || null],
                                        );
                                        if (!existingRel || existingRel.length === 0) {
                                            await manager.query(
                                                `INSERT INTO entity_contacts (entity_id, entity_type, contact_id, role_description, context)
                                             VALUES ($1, $2, $3, $4, $5)`,
                                                [
                                                    orgId,
                                                    EntityType.ORGANIZATION,
                                                    contactId,
                                                    contact.role_description || null,
                                                    'Organization Contact',
                                                ],
                                            );
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Step 3: Process Products
                if (extractedData.products && Array.isArray(extractedData.products)) {
                    for (const product of extractedData.products) {
                        const productId = await this.processProduct(product, organizationMap, manager);
                        if (productId) {
                            productMap.set(product.product_name, productId);

                            // Link product to client record
                            const existingCirProductLink = await manager.query(
                                `SELECT 1 FROM client_information_record_products
                                 WHERE client_information_record_id = $1 AND product_id = $2
                                 LIMIT 1`,
                                [actualClientRecordId, productId],
                            );
                            if (!existingCirProductLink || existingCirProductLink.length === 0) {
                                await manager.query(
                                    `INSERT INTO client_information_record_products (client_information_record_id, product_id)
                                     VALUES ($1, $2)`,
                                    [actualClientRecordId, productId],
                                );
                            }

                            // Process product-organization roles
                            await this.processProductOrganizationRoles(product, productId, organizationMap, manager);
                        }
                    }
                }

                // Step 4: Process Process Configurations
                if (extractedData.process_configurations) {
                    await this.processPConfigurations(
                        actualClientRecordId,
                        extractedData.process_configurations,
                        organizationMap,
                        productMap,
                        contactMap,
                        manager,
                    );
                }

                // Step 5: Process Warehouse Configurations
                if (extractedData.warehouse_configurations && Array.isArray(extractedData.warehouse_configurations)) {
                    await this.processWarehouseConfigurations(
                        actualClientRecordId,
                        extractedData.warehouse_configurations,
                        clientOrgId,
                        productMap,
                        manager,
                    );
                }

                // Step 6: Process Document Approvals
                if (extractedData.client_information_record?.approval) {
                    await this.processDocumentApproval(actualClientRecordId, extractedData.client_information_record.approval, manager);
                }

                // Step 7: Track version changes AFTER all entities have been saved
                const versionInfo = (manager as any).__versionInfo;
                if (versionInfo) {
                    this.logger.log(`Tracking version changes for ${versionInfo.versionMajor}.${versionInfo.versionMinor}`);
                    await this.trackVersionChanges(
                        versionInfo.recordId,
                        versionInfo.versionMajor,
                        versionInfo.versionMinor,
                        versionInfo.userId,
                        manager,
                        versionInfo.oldData,
                        versionInfo.mlJobId,
                        versionInfo.comment,
                    );
                }

                this.logger.log(`Successfully stored all extracted data for client record ${actualClientRecordId} (original ID: ${clientRecordId})`);
            });

            return actualClientRecordId;
        } catch (error) {
            this.logger.error(`Failed to store extracted data for client record ${clientRecordId}: ${error.message}`, error.stack);
            throw new BadRequestException(`Failed to store extracted data: ${error.message}`);
        }
    }

    /**
    * Helper: Create or update client record with extracted data
    * Returns the client organization ID and the final client record ID used
    */
    private async updateClientRecord(
        clientRecordId: string,
        cirData: any,
        manager: any,
        contactMap: Map<string, string>,
        userId?: string, // Optional user ID for versioning
        versionConfig?: {
            targetVersionMajor?: number;
            targetVersionMinor?: number;
            upgradeMajor?: boolean;
            isCreateNew?: boolean; // Flag to indicate if user selected "Create New"
            comment?: string;
        },
        mlJobId?: string,
    ): Promise<{ clientOrgId: string | null; finalClientRecordId: string }> {
        let finalClientRecordId = clientRecordId;

        try {
            let existing = await manager.query(
                `SELECT id, version_major, version_minor, version_string,
                        client_name, client_address, client_website, as_of_date, 
                        services_provided_by_qc, general_overview_notes, document_control_to_client, 
                        sop_training_delivery_electronically, sop_training_delivery_onsite, sop_training_arranged_by
                 FROM client_information_records 
                 WHERE id = $1 AND deleted_at IS NULL`,
                [clientRecordId],
            );
            this.logger.log(`Found existing client record by ID: ${clientRecordId}`);

            finalClientRecordId = clientRecordId;
            let isNewDocument = false;


            if ((!existing || existing.length === 0) && cirData.document_number) {
                const existingByDocNumber = await manager.query(
                    `SELECT id, version_major, version_minor, version_string, 
                            client_name, client_address, client_website, as_of_date, 
                            services_provided_by_qc, general_overview_notes, document_control_to_client, 
                            sop_training_delivery_electronically, sop_training_delivery_onsite, sop_training_arranged_by
                     FROM client_information_records 
                     WHERE document_number = $1 AND client_name = $2 AND deleted_at IS NULL`,
                    [cirData.document_number, cirData.client_name],
                );
                if (existingByDocNumber && existingByDocNumber.length > 0) {
                    // Check if user selected "Create New" but document already exists
                    if (versionConfig?.isCreateNew && userId) {
                        this.logger.warn(`User selected "Create New" but document ${cirData.document_number} and client_name: ${cirData.client_name} already exists`);

                        // Send notification to user about duplicate document
                        try {
                            await this.notificationService.create({
                                userId: userId,
                                type: NotificationType.CIR_DUPLICATE_DOCUMENT_ERROR,
                                category: NotificationCategory.DOCUMENT_WORKFLOW,
                                priority: NotificationPriority.HIGH,
                                title: 'Failed to Create New Client',
                                message: `Failed to create new Client Information Record. Document "${cirData.document_number}" and Client: ${cirData.client_name} already exists in the system.`,
                                metadata: {
                                    documentNumber: cirData.document_number,
                                    existingRecordId: existingByDocNumber[0].id,
                                    existingVersion: existingByDocNumber[0].version_string,
                                },
                                actionUrl: `/clients/records/${existingByDocNumber[0].id}`,
                                relatedEntityId: existingByDocNumber[0].id,
                                relatedEntityType: 'client_information_record',
                            });
                        } catch (notificationError) {
                            this.logger.error(`Failed to send duplicate document notification: ${notificationError.message}`);
                        }

                        throw new ConflictException(`Document "${cirData.document_number}" already exists. Please select "Update Existing Client" instead.`);
                    }

                    finalClientRecordId = existingByDocNumber[0].id;
                    existing = existingByDocNumber;

                    this.logger.log(`Found existing client record by document_number: ${cirData.document_number} and client_name: ${cirData.client_name}, will create minor version upgrade`);
                } else {
                    // New document - will create v1.0
                    isNewDocument = true;
                    this.logger.log(`New document detected: ${cirData.document_number} and client_name: ${cirData.client_name}, will create v1.0`);
                }
            }

            const updateData: any = {};

            if (cirData.document_number) updateData.documentNumber = cirData.document_number;
            if (cirData.as_of_date) updateData.asOfDate = new Date(cirData.as_of_date);
            if (cirData.client_name) updateData.clientName = cirData.client_name;
            if (cirData.client_address) updateData.clientAddress = cirData.client_address;
            if (cirData.client_website) updateData.clientWebsite = cirData.client_website;
            if (cirData.mah_holder !== undefined) updateData.mahHolder = cirData.mah_holder;
            if (cirData.services_provided_by_qc) {
                updateData.servicesProvidedByQc = cirData.services_provided_by_qc as ServicesProvidedType;
            }
            if (cirData.general_overview_notes) updateData.generalOverviewNotes = cirData.general_overview_notes;
            if (cirData.document_control_to_client) updateData.documentControlToClient = cirData.document_control_to_client;
            if (cirData.sop_training_provided !== undefined) updateData.sopTrainingProvided = cirData.sop_training_provided;
            if (cirData.sop_training_delivery_electronically !== undefined) {
                updateData.sopTrainingDeliveryElectronically = cirData.sop_training_delivery_electronically;
            }
            if (cirData.sop_training_delivery_onsite !== undefined) {
                updateData.sopTrainingDeliveryOnsite = cirData.sop_training_delivery_onsite;
            }
            if (cirData.sop_training_arranged_by) updateData.sopTrainingArrangedBy = cirData.sop_training_arranged_by;
            if (cirData.gmp_training_provided !== undefined) updateData.gmpTrainingProvided = cirData.gmp_training_provided;
            if (cirData.gmp_training_delivery_electronically !== undefined) {
                updateData.gmpTrainingDeliveryElectronically = cirData.gmp_training_delivery_electronically;
            }
            if (cirData.gmp_training_delivery_onsite !== undefined) {
                updateData.gmpTrainingDeliveryOnsite = cirData.gmp_training_delivery_onsite;
            }
            if (cirData.gmp_training_arranged_by) updateData.gmpTrainingArrangedBy = cirData.gmp_training_arranged_by;

            // Process client_quality_manual data
            if (cirData.client_quality_manual) {
                if (cirData.client_quality_manual.reference_number) {
                    updateData.clientQualityManualReferenceNumber = cirData.client_quality_manual.reference_number;
                }
                if (cirData.client_quality_manual.document_control_to_client) {
                    updateData.documentControlToClient = cirData.client_quality_manual.document_control_to_client;
                }
            }

            // Handle versioning based on document status
            if (isNewDocument || (!existing || existing.length === 0)) {

                let initialVersionMajor = 1;
                let initialVersionMinor = 0;


                const deletedRecords = await manager.query(
                    `SELECT version_major, version_minor
                     FROM client_information_records
                     WHERE document_number = $1
                     AND deleted_at IS NOT NULL
                     ORDER BY version_major DESC, version_minor DESC
                     LIMIT 1`,
                    [updateData.documentNumber],
                );

                if (deletedRecords && deletedRecords.length > 0) {
                    const highestDeletedMajor = deletedRecords[0].version_major;
                    initialVersionMajor = highestDeletedMajor + 1;
                    initialVersionMinor = 0;
                    this.logger.log(
                        `Found deleted client record "${updateData.documentNumber}" with version ${highestDeletedMajor}.${deletedRecords[0].version_minor}. Starting new record at version ${initialVersionMajor}.${initialVersionMinor}`,
                    );
                } else {
                    this.logger.log(`No deleted records found for "${updateData.documentNumber}". Starting at version 1.0`);
                }

                this.logger.log(`Creating new client information record v${initialVersionMajor}.${initialVersionMinor} for document: ${finalClientRecordId}`);
                const newRecord = await manager.query(
                    `INSERT INTO client_information_records 
                 (id, document_number, as_of_date, client_name, client_address, client_website, mah_holder, services_provided_by_qc, 
                  general_overview_notes, document_control_to_client, sop_training_provided, sop_training_delivery_electronically, 
                  sop_training_delivery_onsite, sop_training_arranged_by, gmp_training_provided, gmp_training_delivery_electronically,
                  gmp_training_delivery_onsite, gmp_training_arranged_by, client_quality_manual_reference_number,version_major, version_minor, 
                  version_created_at, version_created_by)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
                 RETURNING id`,
                    [
                        finalClientRecordId,
                        updateData.documentNumber || null,
                        updateData.asOfDate || null,
                        updateData.clientName || null,
                        updateData.clientAddress || null,
                        updateData.clientWebsite || null,
                        updateData.mahHolder ?? null,
                        updateData.servicesProvidedByQc || null,
                        updateData.generalOverviewNotes || null,
                        updateData.documentControlToClient || null,
                        updateData.sopTrainingProvided || false,
                        updateData.sopTrainingDeliveryElectronically || false,
                        updateData.sopTrainingDeliveryOnsite || false,
                        updateData.sopTrainingArrangedBy || null,
                        updateData.gmpTrainingProvided || false,
                        updateData.gmpTrainingDeliveryElectronically || false,
                        updateData.gmpTrainingDeliveryOnsite || false,
                        updateData.gmpTrainingArrangedBy || null,
                        updateData.clientQualityManualReferenceNumber || null,
                        initialVersionMajor,
                        initialVersionMinor,
                        new Date(), // version_created_at
                        userId || null, // version_created_by
                    ],
                );
                this.logger.log(`Created new client information record v${initialVersionMajor}.${initialVersionMinor} with ID: ${finalClientRecordId}`);
            } else if (existing && existing.length > 0) {
                // EXISTING DOCUMENT: Create NEW version record and mark old as not latest
                this.logger.log(`Creating new version record for document: ${finalClientRecordId}`);
                const previousRecord = existing[0];

                // Calculate version based on config or default logic
                let newVersionMajor: number;
                let newVersionMinor: number;

                if (versionConfig?.targetVersionMajor !== undefined && versionConfig?.targetVersionMinor !== undefined) {
                    // Use user-specified target version
                    newVersionMajor = versionConfig.targetVersionMajor;
                    newVersionMinor = versionConfig.targetVersionMinor;
                    this.logger.log(`Using user-specified version: ${newVersionMajor}.${newVersionMinor}`);
                } else if (versionConfig?.upgradeMajor) {
                    // User chose major upgrade
                    newVersionMajor = previousRecord.version_major + 1;
                    newVersionMinor = 0;
                    this.logger.log(`User selected major upgrade: ${newVersionMajor}.${newVersionMinor}`);
                } else {

                    newVersionMajor = previousRecord.version_major;
                    newVersionMinor = previousRecord.version_minor + 1;

                }

                const newVersionString = `${newVersionMajor}.${newVersionMinor}`;

                // Fetch ALL old data BEFORE updating (for change tracking)
                const oldData = await this.fetchCompleteRecordData(previousRecord.id, manager);

                // Update existing record with new version data (keep same ID)
                await manager.query(
                    `UPDATE client_information_records 
                     SET document_number = $1,
                         as_of_date = $2,
                         client_name = $3,
                         client_address = $4,
                         client_website = $5,
                         mah_holder = $6,
                         services_provided_by_qc = $7,
                         general_overview_notes = $8,
                         document_control_to_client = $9,
                         sop_training_delivery_electronically = $10,
                         sop_training_delivery_onsite = $11,
                         sop_training_arranged_by = $12,
                         version_major = $13,
                         version_minor = $14,
                         version_created_at = $15,
                         version_created_by = $16,
                         updated_at = NOW()
                     WHERE id = $17`,
                    [
                        updateData.documentNumber || previousRecord.document_number,
                        updateData.asOfDate || null,
                        updateData.clientName || null,
                        updateData.clientAddress || null,
                        updateData.clientWebsite || null,
                        updateData.mahHolder ?? null,
                        updateData.servicesProvidedByQc || null,
                        updateData.generalOverviewNotes || null,
                        updateData.documentControlToClient || null,
                        updateData.sopTrainingDeliveryElectronically || false,
                        updateData.sopTrainingDeliveryOnsite || false,
                        updateData.sopTrainingArrangedBy || null,
                        newVersionMajor,
                        newVersionMinor,
                        new Date(), // version_created_at
                        userId || null, // version_created_by
                        previousRecord.id, // Keep same ID
                    ],
                );

                // Keep using the same record ID
                finalClientRecordId = previousRecord.id;

                this.logger.log(`Updated record to version ${newVersionString} for document ${cirData.document_number}, ID: ${finalClientRecordId}`);

                // Store version info for later use
                (manager as any).__versionInfo = {
                    recordId: previousRecord.id,
                    versionMajor: newVersionMajor,
                    versionMinor: newVersionMinor,
                    userId: userId || null,
                    oldData: oldData,
                    mlJobId: mlJobId,
                    comment: versionConfig?.comment,
                };
            }

            // Update general overview, licensable activities, and product storage
            if (cirData.general_overview && Array.isArray(cirData.general_overview)) {
                await manager.query(
                    `DELETE FROM client_information_record_general_overview 
                 WHERE client_information_record_id = $1`,
                    [finalClientRecordId],
                );
                for (const overviewType of cirData.general_overview) {
                    await manager.query(
                        `INSERT INTO client_information_record_general_overview 
                     (client_information_record_id, overview_type, is_selected)
                     VALUES ($1, $2, true)`,
                        [finalClientRecordId, overviewType],
                    );
                }
            }

            if (cirData.licensable_activities && Array.isArray(cirData.licensable_activities)) {
                await manager.query(
                    `DELETE FROM client_information_record_licensable_activities 
                 WHERE client_information_record_id = $1`,
                    [finalClientRecordId],
                );
                for (const activity of cirData.licensable_activities) {
                    await manager.query(
                        `INSERT INTO client_information_record_licensable_activities 
                     (client_information_record_id, activity_type, is_selected)
                     VALUES ($1, $2, true)`,
                        [finalClientRecordId, activity],
                    );
                }
            }

            if (cirData.product_storage_types && Array.isArray(cirData.product_storage_types)) {
                await manager.query(
                    `DELETE FROM client_information_record_product_storage 
                 WHERE client_information_record_id = $1`,
                    [finalClientRecordId],
                );
                for (const storageType of cirData.product_storage_types) {
                    await manager.query(
                        `INSERT INTO client_information_record_product_storage 
                     (client_information_record_id, storage_type, is_selected)
                     VALUES ($1, $2, true)`,
                        [finalClientRecordId, storageType],
                    );
                }
            }



            // Step: Create or find client organization and link it to the client record
            let clientOrgId: string | null = null;
            if (cirData.client_name) {
                const existingOrg = await manager.query(
                    `SELECT id FROM organizations 
                 WHERE LOWER(organization_name) = LOWER($1) AND deleted_at IS NULL 
                 LIMIT 1`,
                    [cirData.client_name],
                );

                if (existingOrg && existingOrg.length > 0) {
                    clientOrgId = existingOrg[0].id;
                    await manager.query(
                        `UPDATE organizations 
                     SET address = COALESCE($1, address),
                         organization_type = $2
                     WHERE id = $3`,
                        [
                            cirData.client_address || null,
                            OrganizationType.CLIENT,
                            clientOrgId,
                        ],
                    );
                } else {
                    // Create new client organization
                    const orgResult = await manager.query(
                        `INSERT INTO organizations 
                     (organization_name, address, organization_type, country, is_mra)
                     VALUES ($1, $2, $3, $4, $5)
                     RETURNING id`,
                        [
                            cirData.client_name,
                            cirData.client_address || null,
                            OrganizationType.CLIENT,
                            null, // country not directly available in client_information_record
                            false,
                        ],
                    );
                    clientOrgId = orgResult[0].id;
                }

                // Link client organization to client record
                const existingClientOrgLink = await manager.query(
                    `SELECT 1 FROM client_information_record_organizations
                     WHERE client_information_record_id = $1 AND organization_id = $2
                     LIMIT 1`,
                    [finalClientRecordId, clientOrgId],
                );
                if (!existingClientOrgLink || existingClientOrgLink.length === 0) {
                    await manager.query(
                        `INSERT INTO client_information_record_organizations (client_information_record_id, organization_id)
                         VALUES ($1, $2)`,
                        [finalClientRecordId, clientOrgId],
                    );
                }
            }

            // Step: Process client contacts and link them to the client record
            if (cirData.contacts && Array.isArray(cirData.contacts)) {
                for (const contactData of cirData.contacts) {
                    const contactId = await this.processContact(contactData, manager);
                    if (contactId) {
                        const contactKey = `${contactData.full_name}_${contactData.email}`;
                        contactMap.set(contactKey, contactId);


                        const existingEntityContact = await manager.query(
                            `SELECT id FROM entity_contacts 
                         WHERE entity_id = $1 AND entity_type = $2 AND contact_id = $3 AND deleted_at IS NULL
                         LIMIT 1`,
                            [finalClientRecordId, EntityType.CLIENT_RECORD, contactId],
                        );
                        if (!existingEntityContact || existingEntityContact.length === 0) {
                            await manager.query(
                                `INSERT INTO entity_contacts (entity_id, entity_type, contact_id, role_description, context)
                             VALUES ($1, $2, $3, $4, $5)`,
                                [
                                    finalClientRecordId,
                                    EntityType.CLIENT_RECORD,
                                    contactId,
                                    contactData.role_description || null,
                                    'Client Record Contact',
                                ],
                            );
                        }
                    }
                }
            }

            // Step: Process client_quality_manual contacts and link them to the client record
            if (cirData.client_quality_manual?.contacts && Array.isArray(cirData.client_quality_manual.contacts)) {
                for (const contactData of cirData.client_quality_manual.contacts) {
                    const contactId = await this.processContact(contactData, manager);
                    if (contactId) {
                        const contactKey = `${contactData.full_name}_${contactData.email}`;
                        contactMap.set(contactKey, contactId);

                        const existingEntityContact = await manager.query(
                            `SELECT id FROM entity_contacts 
                         WHERE entity_id = $1 AND entity_type = $2 AND contact_id = $3 AND deleted_at IS NULL
                         LIMIT 1`,
                            [finalClientRecordId, EntityType.CLIENT_QUALITY_MANUAL, contactId],
                        );
                        if (!existingEntityContact || existingEntityContact.length === 0) {
                            await manager.query(
                                `INSERT INTO entity_contacts (entity_id, entity_type, contact_id, role_description, context)
                             VALUES ($1, $2, $3, $4, $5)`,
                                [
                                    finalClientRecordId,
                                    EntityType.CLIENT_QUALITY_MANUAL,
                                    contactId,
                                    contactData.role_description || null,
                                    'Client Quality Manual Contact',
                                ],
                            );
                        }
                    }
                }
            }

            return { clientOrgId, finalClientRecordId };
        } catch (error) {
            this.logger.error(`Failed to update client record ${finalClientRecordId}: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Helper: Process organization - create or find by name
     */
    private async processOrganization(orgData: any, manager: any): Promise<string | null> {

        if (!orgData.organization_name) {
            this.logger.warn('Skipping organization with missing organization_name');
            return null;
        }

        try {
            const orgType = orgData.organization_type || OrganizationType.CLIENT;

            // Match by both name AND organization_type to support multiple roles for same organization
            const existing = await manager.query(
                `SELECT id FROM organizations
                 WHERE LOWER(organization_name) = LOWER($1)
                 AND organization_type = $2
                 AND deleted_at IS NULL
                 LIMIT 1`,
                [orgData.organization_name, orgType],
            );

            let orgId: string;

            if (existing && existing.length > 0) {
                orgId = existing[0].id;

                const updateData: any = {
                    address: orgData.address || null,
                    country: orgData.country || null,
                    delNumber: orgData.del_number || null,
                    mdelNumber: orgData.mdel_number || null,
                    nhpSiteLicence: orgData.nhp_site_licence || null,
                    dealersLicence: orgData.dealers_licence || null,
                    hasDel: orgData.has_del !== undefined ? orgData.has_del : false,
                    hasMdel: orgData.has_mdel !== undefined ? orgData.has_mdel : false,
                    hasNhpSiteLicence: orgData.has_nhp_site_licence !== undefined ? orgData.has_nhp_site_licence : false,
                    hasDealersLicence: orgData.has_dealers_licence !== undefined ? orgData.has_dealers_licence : false,
                    qualityAgreement: orgData.quality_agreement || null,
                    isWholesaleLicenseConfirmed:
                        orgData.wholesale_licence_status?.is_confirmed !== undefined
                            ? orgData.wholesale_licence_status?.is_confirmed
                            : null,
                    wholesaleLicenseMethod: orgData.wholesale_licence_status?.confirmation_method || null,
                    sampleRetentionAnnex: orgData.sample_retention_annex || null,
                    additionalLicensableActivities: orgData.additional_licensable_activities || null,
                    notes: orgData.notes || null,
                };

                if (orgData.testing_services && Array.isArray(orgData.testing_services)) {
                    updateData.testingServiceApi = orgData.testing_services.includes('API');
                    updateData.testingServiceId = orgData.testing_services.includes('ID');
                    updateData.testingServiceConfirmatory = orgData.testing_services.includes('Confirmatory');
                    updateData.testingServiceStability = orgData.testing_services.includes('Stability');
                }

                Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key]);
                await manager.update('organizations', { id: orgId }, updateData);
            } else {

                const testingServices = orgData.testing_services || [];
                const testingServiceApi = testingServices.includes('API');
                const testingServiceId = testingServices.includes('ID');
                const testingServiceConfirmatory = testingServices.includes('Confirmatory');
                const testingServiceStability = testingServices.includes('Stability');

                const result = await manager.query(
                    `INSERT INTO organizations
                     (organization_name, address, country, organization_type, del_number, mdel_number, nhp_site_licence,
                      dealers_licence, is_mra, has_del, has_mdel, has_nhp_site_licence, has_dealers_licence,
                      quality_agreement, is_wholesale_license_confirmed, wholesale_license_method,
                      sample_retention_annex, additional_licensable_activities, notes,
                      testing_service_api, testing_service_id, testing_service_confirmatory, testing_service_stability)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
                     RETURNING id`,
                    [
                        orgData.organization_name,
                        orgData.address || null,
                        orgData.country || null,
                        orgType,
                        orgData.del_number || null,
                        orgData.mdel_number || null,
                        orgData.nhp_site_licence || null,
                        orgData.dealers_licence || null,
                        orgData.is_mra || false,
                        orgData.has_del || false,
                        orgData.has_mdel || false,
                        orgData.has_nhp_site_licence || false,
                        orgData.has_dealers_licence || false,
                        orgData.quality_agreement || null,
                        orgData.wholesale_licence_status?.is_confirmed !== undefined
                            ? orgData.wholesale_licence_status?.is_confirmed
                            : null,
                        orgData.wholesale_licence_status?.confirmation_method || null,
                        orgData.sample_retention_annex || null,
                        orgData.additional_licensable_activities || null,
                        orgData.notes || null,
                        testingServiceApi,
                        testingServiceId,
                        testingServiceConfirmatory,
                        testingServiceStability,
                    ],
                );
                orgId = result[0].id;
            }

            return orgId;
        } catch (error) {
            this.logger.error(`Failed to process organization ${orgData.organization_name}: ${error.message}`, error.stack);
            throw error;
        }
    }

    private normalizeOrganizationNameForKey(name: string): string {
        return String(name || '').trim().toLowerCase();
    }

    private buildOrganizationNameKey(name: string): string {
        return `__org__name__:${this.normalizeOrganizationNameForKey(name)}`;
    }

    private buildOrganizationTypeNameKey(name: string, orgType: OrganizationType): string {
        return `__org__type__:${orgType}:${this.normalizeOrganizationNameForKey(name)}`;
    }

    private getOrganizationIdFromMap(
        organizationMap: Map<string, string>,
        organizationName: string,
        orgType?: OrganizationType,
        strictType: boolean = false,
    ): string | null {
        if (!organizationName) {
            return null;
        }

        if (orgType) {
            const typed = organizationMap.get(this.buildOrganizationTypeNameKey(organizationName, orgType)) || null;
            if (typed || strictType) {
                return typed;
            }
        }

        return organizationMap.get(this.buildOrganizationNameKey(organizationName)) || null;
    }

    private tryParseJson(value: string): any | null {
        try {
            return JSON.parse(value);
        } catch {
            return null;
        }
    }

    private extractMlErrorMessage(raw: any): string | undefined {
        if (!raw) {
            return undefined;
        }

        if (typeof raw === 'string') {
            const trimmed = raw.trim();

            const asJson = this.tryParseJson(trimmed);
            if (asJson && typeof asJson.errorMessage === 'string') {
                return asJson.errorMessage;
            }
            if (asJson && typeof asJson.message === 'string') {
                return asJson.message;
            }

            const firstBrace = trimmed.indexOf('{');
            const lastBrace = trimmed.lastIndexOf('}');
            if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
                const jsonSlice = trimmed.slice(firstBrace, lastBrace + 1);
                const parsed = this.tryParseJson(jsonSlice);
                if (parsed && typeof parsed.errorMessage === 'string') {
                    return parsed.errorMessage;
                }
                if (parsed && typeof parsed.message === 'string') {
                    return parsed.message;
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

    /**
     * Helper: Process contact - create or find by email/name
     */
    private async processContact(contactData: any, manager: any): Promise<string | null> {
        if (!contactData.full_name && !contactData.email) return null;

        const fullName = contactData.full_name || 'NA';

        try {

            const existing = await manager.query(
                `SELECT id FROM contacts 
                 WHERE LOWER(COALESCE(full_name,'')) = LOWER(COALESCE($1,''))
                   AND LOWER(COALESCE(position_title,'')) = LOWER(COALESCE($2,''))
                   AND LOWER(COALESCE(email,'')) = LOWER(COALESCE($3,''))
                   AND deleted_at IS NULL
                 LIMIT 1`,
                [fullName, contactData.position_title || '', contactData.email || ''],
            );

            let contactId: string;
            if (existing && existing.length > 0) {
                contactId = existing[0].id;

                await manager.query(
                    `UPDATE contacts 
                     SET full_name = COALESCE($1, full_name),
                         position_title = COALESCE($2, position_title),
                         email = COALESCE($3, email),
                         phone = COALESCE($4, phone)
                     WHERE id = $5`,
                    [
                        contactData.full_name || null,
                        contactData.position_title || null,
                        contactData.email || null,
                        contactData.phone || null,
                        contactId,
                    ],
                );
            } else {

                const result = await manager.query(
                    `INSERT INTO contacts (full_name, position_title, email, phone)
                     VALUES ($1, $2, $3, $4)
                     RETURNING id`,
                    [
                        fullName,
                        contactData.position_title || null,
                        contactData.email || null,
                        contactData.phone || null,
                    ],
                );
                contactId = result[0].id;
            }

            return contactId;
        } catch (error) {
            this.logger.error(`Failed to process contact: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Helper: Process product - create or find by name
     */
    private async processProduct(productData: any, organizationMap: Map<string, string>, manager: any): Promise<string | null> {

        if (!productData.product_name) {
            this.logger.warn('Skipping product with missing product_name');
            return null;
        }

        try {

            const existing = await manager.query(
                `SELECT id FROM products 
             WHERE LOWER(product_name) = LOWER($1) AND deleted_at IS NULL 
             LIMIT 1`,
                [productData.product_name],
            );

            let productId: string;
            if (existing && existing.length > 0) {
                productId = existing[0].id;
            } else {

                let mahOrganizationId: string | null = null;
                if (productData.mah_organization_name) {
                    mahOrganizationId = this.getOrganizationIdFromMap(
                        organizationMap,
                        productData.mah_organization_name,
                        OrganizationType.MAH,
                        true,
                    );
                }

                const result = await manager.query(
                    `INSERT INTO products (product_name, alternate_name, mah_organization_id)
                 VALUES ($1, $2, $3)
                 RETURNING id`,
                    [
                        productData.product_name,
                        productData.alternate_name || null,
                        mahOrganizationId,
                    ],
                );
                productId = result[0].id;
            }

            return productId;
        } catch (error) {
            this.logger.error(`Failed to process product ${productData.product_name}: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Helper: Process product-organization roles
     */
    private async processProductOrganizationRoles(
        productData: any,
        productId: string,
        organizationMap: Map<string, string>,
        manager: any,
    ): Promise<void> {
        try {
            if (productData.fabricators && Array.isArray(productData.fabricators)) {
                for (const roleItem of productData.fabricators) {
                    const orgId = this.getOrganizationIdFromMap(
                        organizationMap,
                        roleItem.organization_name,
                        OrganizationType.FABRICATOR_MANUFACTURER,
                        true,
                    );
                    if (orgId) {
                        const isPrimary = roleItem.role_type === 'Primary' || roleItem.role_type === null || !roleItem.role_type;

                        // Check if role already exists
                        const existing = await manager.query(
                            `SELECT id FROM product_organization_roles
                             WHERE product_id = $1 AND organization_id = $2 AND role_type = $3 AND deleted_at IS NULL
                             LIMIT 1`,
                            [productId, orgId, OrganizationType.FABRICATOR_MANUFACTURER],
                        );

                        if (existing && existing.length > 0) {
                            await manager.query(
                                `UPDATE product_organization_roles
                                 SET is_primary_for_role = $1, notes = $2, updated_at = NOW()
                                 WHERE id = $3`,
                                [isPrimary, roleItem.notes || null, existing[0].id],
                            );
                        } else {
                            await manager.query(
                                `INSERT INTO product_organization_roles
                                 (product_id, organization_id, role_type, is_primary_for_role, notes)
                                 VALUES ($1, $2, $3, $4, $5)`,
                                [productId, orgId, OrganizationType.FABRICATOR_MANUFACTURER, isPrimary, roleItem.notes || null],
                            );
                        }
                    }
                }
            }

            if (productData.packagers_labellers && Array.isArray(productData.packagers_labellers)) {
                for (const roleItem of productData.packagers_labellers) {
                    let roleType = OrganizationType.PRIMARY_PACKAGER;
                    const roleTypeStr = roleItem.role_type?.toLowerCase() || '';
                    if (roleTypeStr.includes('primary')) {
                        roleType = OrganizationType.PRIMARY_PACKAGER;
                    } else if (roleTypeStr.includes('secondary')) {
                        roleType = OrganizationType.SECONDARY_PACKAGER;
                    } else if (roleTypeStr.includes('label')) {
                        roleType = OrganizationType.PRIMARY_LABELER;
                    }

                    const orgId =
                        this.getOrganizationIdFromMap(organizationMap, roleItem.organization_name, roleType, true) ||
                        this.getOrganizationIdFromMap(
                            organizationMap,
                            roleItem.organization_name,
                            OrganizationType.PRIMARY_PACKAGER,
                        );
                    if (orgId) {

                        const isPrimary = roleTypeStr.includes('primary') || (roleItem.role_type === null || !roleItem.role_type);

                        // Check if role already exists
                        const existing = await manager.query(
                            `SELECT id FROM product_organization_roles
                             WHERE product_id = $1 AND organization_id = $2 AND role_type = $3 AND deleted_at IS NULL
                             LIMIT 1`,
                            [productId, orgId, roleType],
                        );

                        if (existing && existing.length > 0) {
                            await manager.query(
                                `UPDATE product_organization_roles
                                 SET is_primary_for_role = $1, notes = $2, updated_at = NOW()
                                 WHERE id = $3`,
                                [isPrimary, roleItem.notes || null, existing[0].id],
                            );
                        } else {
                            await manager.query(
                                `INSERT INTO product_organization_roles
                                 (product_id, organization_id, role_type, is_primary_for_role, notes)
                                 VALUES ($1, $2, $3, $4, $5)`,
                                [productId, orgId, roleType, isPrimary, roleItem.notes || null],
                            );
                        }
                    }
                }
            }

            if (productData.testers && Array.isArray(productData.testers)) {
                for (const roleItem of productData.testers) {
                    // Determine tester type based on role_type string
                    let roleType = OrganizationType.TESTER_RELEASE;
                    const roleTypeStr = roleItem.role_type?.toLowerCase() || '';

                    if (roleTypeStr.includes('micro')) {
                        roleType = OrganizationType.TESTER_RELEASE_MICRO;
                    } else if (roleTypeStr.includes('full')) {
                        roleType = OrganizationType.TESTER_FULL_TEST;
                    } else if (roleTypeStr.includes('confirmatory')) {
                        roleType = OrganizationType.TESTER_CONFIRMATORY;
                    } else if (roleTypeStr.includes('id')|| roleTypeStr.includes('identity')) {
                        roleType = OrganizationType.TESTER_ID;
                    } else if (roleTypeStr.includes('stability')) {
                        roleType = OrganizationType.TESTER_STABILITY;
                    }               

                    const orgId = this.getOrganizationIdFromMap(
                        organizationMap,
                        roleItem.organization_name,
                        roleType,
                        true,
                    );
                    if (orgId) {
                        const isPrimary = roleTypeStr.includes('primary') || roleItem.role_type === null || !roleItem.role_type;

                        // Check if role already exists
                        const existing = await manager.query(
                            `SELECT id FROM product_organization_roles
                             WHERE product_id = $1 AND organization_id = $2 AND role_type = $3 AND deleted_at IS NULL
                             LIMIT 1`,
                            [productId, orgId, roleType],
                        );

                        if (existing && existing.length > 0) {
                            await manager.query(
                                `UPDATE product_organization_roles
                                 SET is_primary_for_role = $1, notes = $2, updated_at = NOW()
                                 WHERE id = $3`,
                                [isPrimary, roleItem.notes || null, existing[0].id],
                            );
                        } else {
                            await manager.query(
                                `INSERT INTO product_organization_roles
                                 (product_id, organization_id, role_type, is_primary_for_role, notes)
                                 VALUES ($1, $2, $3, $4, $5)`,
                                [productId, orgId, roleType, isPrimary, roleItem.notes || null],
                            );
                        }
                    }
                }
            }
        } catch (error) {
            this.logger.error(`Failed to process product-organization roles for product ${productId}: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Helper: Process process configurations
     */
    private async processPConfigurations(
        clientRecordId: string,
        processConfigs: any,
        organizationMap: Map<string, string>,
        productMap: Map<string, string>,
        contactMap: Map<string, string>,
        manager: any,
    ): Promise<void> {
        try {
            if (processConfigs.disposition_process) {
                // Check if config exists
                const existing = await manager.query(
                    `SELECT id FROM disposition_process_configs
                     WHERE client_information_record_id = $1 AND deleted_at IS NULL
                     LIMIT 1`,
                    [clientRecordId],
                );

                let configId: string;
                if (existing && existing.length > 0) {
                    // Update existing config
                    configId = existing[0].id;
                    await manager.query(
                        `UPDATE disposition_process_configs
                         SET sampling_required = $1, sampling_notes = $2,
                             packaging_inspection_by_qnc = $3, packaging_inspection_by_qnc_comments = $4,
                             test_sample_requires_datalogger = $5, test_sample_requires_datalogger_comments = $6,
                             approval_email_to = $7, approval_email_cc = $8, notes = $9, updated_at = NOW()
                         WHERE id = $10`,
                        [
                            processConfigs.disposition_process.sampling_required || false,
                            processConfigs.disposition_process.sampling_notes || null,
                            processConfigs.disposition_process.packaging_inspection_by_qnc || false,
                            processConfigs.disposition_process.packaging_inspection_by_qnc_comments || null,
                            processConfigs.disposition_process.test_sample_requires_datalogger || false,
                            processConfigs.disposition_process.test_sample_requires_datalogger_comments || null,
                            processConfigs.disposition_process.approval_email_to || null,
                            processConfigs.disposition_process.approval_email_cc || null,
                            processConfigs.disposition_process.notes || null,
                            configId,
                        ],
                    );
                } else {
                    // Insert new config
                    const dispConfig = await manager.query(
                        `INSERT INTO disposition_process_configs
                         (client_information_record_id, sampling_required, sampling_notes,
                          packaging_inspection_by_qnc, packaging_inspection_by_qnc_comments,
                          test_sample_requires_datalogger, test_sample_requires_datalogger_comments,
                          approval_email_to, approval_email_cc, notes)
                         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                         RETURNING id`,
                        [
                            clientRecordId,
                            processConfigs.disposition_process.sampling_required || false,
                            processConfigs.disposition_process.sampling_notes || null,
                            processConfigs.disposition_process.packaging_inspection_by_qnc || false,
                            processConfigs.disposition_process.packaging_inspection_by_qnc_comments || null,
                            processConfigs.disposition_process.test_sample_requires_datalogger || false,
                            processConfigs.disposition_process.test_sample_requires_datalogger_comments || null,
                            processConfigs.disposition_process.approval_email_to || null,
                            processConfigs.disposition_process.approval_email_cc || null,
                            processConfigs.disposition_process.notes || null,
                        ],
                    );
                    configId = dispConfig[0].id;
                }


                if (processConfigs.disposition_process.product_qa_package_providers && Array.isArray(processConfigs.disposition_process.product_qa_package_providers)) {
                    for (const provider of processConfigs.disposition_process.product_qa_package_providers) {

                        let contactId: string | null = null;
                        if (provider.contact_name || provider.contact_email) {
                            const contactKey = `${provider.contact_name || ''}_${provider.contact_email || ''}`;
                            contactId = contactMap.get(contactKey) || null;
                            if (!contactId) {
                                const fullName = provider.contact_name || 'NA';
                                const contactResult = await manager.query(
                                    `INSERT INTO contacts (full_name, email)
                                 VALUES ($1, $2)
                                 RETURNING id`,
                                    [fullName, provider.contact_email || null],
                                );
                                if (contactResult && contactResult.length > 0 && contactResult[0].id) {
                                    contactId = contactResult[0].id;
                                    if (contactId) {
                                        contactMap.set(contactKey, contactId);
                                    }
                                }
                            }
                        }

                        if (contactId && configId) {
                            const existingDispositionContact = await manager.query(
                                `SELECT id FROM disposition_process_contacts
                                 WHERE disposition_process_config_id = $1
                                   AND contact_id = $2
                                   AND contact_type = $3
                                   AND deleted_at IS NULL
                                 LIMIT 1`,
                                [configId, contactId, 'QA_DOC_PACKAGE_PROVIDER'],
                            );

                            if (!existingDispositionContact || existingDispositionContact.length === 0) {
                                await manager.query(
                                    `INSERT INTO disposition_process_contacts
                                     (disposition_process_config_id, contact_id, contact_type)
                                     VALUES ($1, $2, $3)`,
                                    [configId, contactId, 'QA_DOC_PACKAGE_PROVIDER'],
                                );
                            }
                        }
                    }
                }

                if (processConfigs.disposition_process.receiving_docs_provider_contacts && Array.isArray(processConfigs.disposition_process.receiving_docs_provider_contacts)) {
                    for (const contactData of processConfigs.disposition_process.receiving_docs_provider_contacts) {
                        const contactId = await this.processContact(contactData, manager);
                        if (contactId) {
                            const contactKey = `${contactData.full_name}_${contactData.email}`;
                            contactMap.set(contactKey, contactId);

                            const existingDispositionContact = await manager.query(
                                `SELECT id FROM disposition_process_contacts
                                 WHERE disposition_process_config_id = $1
                                   AND contact_id = $2
                                   AND contact_type = $3
                                   AND deleted_at IS NULL
                                 LIMIT 1`,
                                [configId, contactId, 'RECEIVING_DOCS_PROVIDER'],
                            );

                            if (!existingDispositionContact || existingDispositionContact.length === 0) {
                                await manager.query(
                                    `INSERT INTO disposition_process_contacts
                                     (disposition_process_config_id, contact_id, contact_type)
                                     VALUES ($1, $2, $3)`,
                                    [configId, contactId, 'RECEIVING_DOCS_PROVIDER'],
                                );
                            }
                        }
                    }
                }
            }

            if (processConfigs.hc_lot_release) {
                if (processConfigs.hc_lot_release.products && Array.isArray(processConfigs.hc_lot_release.products)) {
                    for (const productName of processConfigs.hc_lot_release.products) {
                        const productId = productMap.get(productName);
                        if (productId) {
                            // Check if config exists
                            const existing = await manager.query(
                                `SELECT id FROM hc_lot_release_configs
                                 WHERE client_information_record_id = $1 AND product_id = $2 AND deleted_at IS NULL
                                 LIMIT 1`,
                                [clientRecordId, productId],
                            );

                            if (existing && existing.length > 0) {
                                await manager.query(
                                    `UPDATE hc_lot_release_configs
                                     SET submitted_by = $1, submission_email_to = $2, "group" = $3, notes = $4, updated_at = NOW()
                                     WHERE id = $5`,
                                    [
                                        processConfigs.hc_lot_release.submitted_by || null,
                                        processConfigs.hc_lot_release.submission_email_to || null,
                                        processConfigs.hc_lot_release.group || null,
                                        processConfigs.hc_lot_release.notes || null,
                                        existing[0].id,
                                    ],
                                );
                            } else {
                                await manager.query(
                                    `INSERT INTO hc_lot_release_configs
                                     (client_information_record_id, product_id, submitted_by, submission_email_to, "group", notes)
                                     VALUES ($1, $2, $3, $4, $5, $6)`,
                                    [
                                        clientRecordId,
                                        productId,
                                        processConfigs.hc_lot_release.submitted_by || null,
                                        processConfigs.hc_lot_release.submission_email_to || null,
                                        processConfigs.hc_lot_release.group || null,
                                        processConfigs.hc_lot_release.notes || null,
                                    ],
                                );
                            }
                        }
                    }
                } else {
                    // Check if config exists (without product_id)
                    const existing = await manager.query(
                        `SELECT id FROM hc_lot_release_configs
                         WHERE client_information_record_id = $1 AND product_id IS NULL AND deleted_at IS NULL
                         LIMIT 1`,
                        [clientRecordId],
                    );

                    if (existing && existing.length > 0) {
                        await manager.query(
                            `UPDATE hc_lot_release_configs
                             SET submitted_by = $1, submission_email_to = $2, "group" = $3, notes = $4, updated_at = NOW()
                             WHERE id = $5`,
                            [
                                processConfigs.hc_lot_release.submitted_by || null,
                                processConfigs.hc_lot_release.submission_email_to || null,
                                processConfigs.hc_lot_release.group || null,
                                processConfigs.hc_lot_release.notes || null,
                                existing[0].id,
                            ],
                        );
                    } else {
                        await manager.query(
                            `INSERT INTO hc_lot_release_configs
                             (client_information_record_id, submitted_by, submission_email_to, "group", notes)
                             VALUES ($1, $2, $3, $4, $5)`,
                            [
                                clientRecordId,
                                processConfigs.hc_lot_release.submitted_by || null,
                                processConfigs.hc_lot_release.submission_email_to || null,
                                processConfigs.hc_lot_release.group || null,
                                processConfigs.hc_lot_release.notes || null,
                            ],
                        );
                    }
                }
            }

            if (processConfigs.complaints_process) {
                let intakeOrgId: string | null = null;
                if (processConfigs.complaints_process.intake_organization_name) {
                    intakeOrgId = organizationMap.get(processConfigs.complaints_process.intake_organization_name) || null;
                }

                // Check if config exists
                const existing = await manager.query(
                    `SELECT id FROM complaints_process_configs
                     WHERE client_information_record_id = $1 AND deleted_at IS NULL
                     LIMIT 1`,
                    [clientRecordId],
                );

                if (existing && existing.length > 0) {
                    await manager.query(
                        `UPDATE complaints_process_configs
                         SET intake_report_organization_id = $1, intake_report_phone = $2,
                             first_provided_to_email = $3, qnc_receives_from_email = $4,
                             reconciliation_required = $5, reconciliation_frequency = $6,
                             investigation_report_due_days = $7, zen_project_due_days = $8,
                             notes = $9, updated_at = NOW()
                         WHERE id = $10`,
                        [
                            intakeOrgId,
                            processConfigs.complaints_process.intake_phone || null,
                            processConfigs.complaints_process.first_provided_to_email || null,
                            processConfigs.complaints_process.qnc_receives_from_email || null,
                            processConfigs.complaints_process.reconciliation_required || false,
                            processConfigs.complaints_process.reconciliation_frequency || null,
                            processConfigs.complaints_process.investigation_report_due_days ?? null,
                            processConfigs.complaints_process.zen_project_due_days ?? null,
                            processConfigs.complaints_process.notes || null,
                            existing[0].id,
                        ],
                    );
                } else {
                    await manager.query(
                        `INSERT INTO complaints_process_configs
                         (client_information_record_id, intake_report_organization_id, intake_report_phone,
                          first_provided_to_email, qnc_receives_from_email, reconciliation_required,
                          reconciliation_frequency, investigation_report_due_days, zen_project_due_days, notes)
                         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                        [
                            clientRecordId,
                            intakeOrgId,
                            processConfigs.complaints_process.intake_phone || null,
                            processConfigs.complaints_process.first_provided_to_email || null,
                            processConfigs.complaints_process.qnc_receives_from_email || null,
                            processConfigs.complaints_process.reconciliation_required || false,
                            processConfigs.complaints_process.reconciliation_frequency || null,
                            processConfigs.complaints_process.investigation_report_due_days ?? null,
                            processConfigs.complaints_process.zen_project_due_days ?? null,
                            processConfigs.complaints_process.notes || null,
                        ],
                    );
                }

                if (processConfigs.complaints_process.complaint_sops && Array.isArray(processConfigs.complaints_process.complaint_sops)) {
                    const configResult = await manager.query(
                        `SELECT id FROM complaints_process_configs
                         WHERE client_information_record_id = $1 AND deleted_at IS NULL
                         LIMIT 1`,
                        [clientRecordId],
                    );
                    const complaintsConfigId = configResult && configResult.length > 0 ? configResult[0].id : null;

                    if (complaintsConfigId) {
                        for (const sop of processConfigs.complaints_process.complaint_sops) {
                            if (!sop?.sop_number) {
                                continue;
                            }

                            const existingSop = await manager.query(
                                `SELECT id FROM sops
                                 WHERE sop_number = $1
                                   AND COALESCE(sop_revision, '') = COALESCE($2, '')
                                   AND deleted_at IS NULL
                                 LIMIT 1`,
                                [sop.sop_number, sop.sop_revision || null],
                            );

                            let sopId: string;
                            if (existingSop && existingSop.length > 0) {
                                sopId = existingSop[0].id;
                                await manager.query(
                                    `UPDATE sops
                                     SET sop_title = $1, updated_at = NOW()
                                     WHERE id = $2`,
                                    [sop.sop_title || null, sopId],
                                );
                            } else {
                                const inserted = await manager.query(
                                    `INSERT INTO sops (sop_number, sop_revision, sop_title, context)
                                     VALUES ($1, $2, $3, $4)
                                     RETURNING id`,
                                    [sop.sop_number, sop.sop_revision || null, sop.sop_title || null, 'Complaints'],
                                );
                                sopId = inserted[0].id;
                            }

                            const existingJoin = await manager.query(
                                `SELECT id, deleted_at FROM complaints_process_config_sops
                                 WHERE complaints_process_config_id = $1
                                   AND sop_id = $2
                                 LIMIT 1`,
                                [complaintsConfigId, sopId],
                            );

                            if (!existingJoin || existingJoin.length === 0) {
                                await manager.query(
                                    `INSERT INTO complaints_process_config_sops (complaints_process_config_id, sop_id)
                                     VALUES ($1, $2)`,
                                    [complaintsConfigId, sopId],
                                );
                            } else if (existingJoin[0].deleted_at) {
                                await manager.query(
                                    `UPDATE complaints_process_config_sops
                                     SET deleted_at = NULL, updated_at = NOW()
                                     WHERE id = $1`,
                                    [existingJoin[0].id],
                                );
                            }
                        }
                    }
                }
            }

            if (processConfigs.pharmacovigilance_process) {
                let assessmentOrgId: string | null = null;
                if (processConfigs.pharmacovigilance_process.assessment_organization_name) {
                    assessmentOrgId = this.getOrganizationIdFromMap(
                        organizationMap,
                        processConfigs.pharmacovigilance_process.assessment_organization_name,
                    );
                }
                let pmsOrgId: string | null = null;
                if (processConfigs.pharmacovigilance_process.pms_organization_name) {
                    pmsOrgId = this.getOrganizationIdFromMap(
                        organizationMap,
                        processConfigs.pharmacovigilance_process.pms_organization_name,
                    );
                }
                let literatureSearchOrgId: string | null = null;
                if (processConfigs.pharmacovigilance_process.literature_search_organization_name) {
                    literatureSearchOrgId = this.getOrganizationIdFromMap(
                        organizationMap,
                        processConfigs.pharmacovigilance_process.literature_search_organization_name,
                    );
                }

                // Check if config exists
                const existing = await manager.query(
                    `SELECT id FROM pv_process_configs
                     WHERE client_information_record_id = $1 AND deleted_at IS NULL
                     LIMIT 1`,
                    [clientRecordId],
                );

                if (existing && existing.length > 0) {
                    await manager.query(
                        `UPDATE pv_process_configs
                         SET ae_assessment_organization_id = $1, ae_reporting_email = $2,
                             pms_organization_id = $3, pms_email = $4,
                             literature_search_organization_id = $5,
                             qnc_conducting_gvp_self_inspection = $6, gvp_self_inspection_frequency = $7,
                             notes = $8, updated_at = NOW()
                         WHERE id = $9`,
                        [
                            assessmentOrgId,
                            processConfigs.pharmacovigilance_process.reporting_email || null,
                            pmsOrgId,
                            processConfigs.pharmacovigilance_process.pms_email || null,
                            literatureSearchOrgId,
                            processConfigs.pharmacovigilance_process.qnc_conducting_gvp_self_inspection || false,
                            processConfigs.pharmacovigilance_process.gvp_self_inspection_frequency || null,
                            processConfigs.pharmacovigilance_process.notes || null,
                            existing[0].id,
                        ],
                    );
                } else {
                    await manager.query(
                        `INSERT INTO pv_process_configs
                         (client_information_record_id, ae_assessment_organization_id, ae_reporting_email,
                          pms_organization_id, pms_email, literature_search_organization_id,
                          qnc_conducting_gvp_self_inspection, gvp_self_inspection_frequency, notes)
                         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
                        [
                            clientRecordId,
                            assessmentOrgId,
                            processConfigs.pharmacovigilance_process.reporting_email || null,
                            pmsOrgId,
                            processConfigs.pharmacovigilance_process.pms_email || null,
                            literatureSearchOrgId,
                            processConfigs.pharmacovigilance_process.qnc_conducting_gvp_self_inspection || false,
                            processConfigs.pharmacovigilance_process.gvp_self_inspection_frequency || null,
                            processConfigs.pharmacovigilance_process.notes || null,
                        ],
                    );
                }

                if (processConfigs.pharmacovigilance_process.pv_process_sops && Array.isArray(processConfigs.pharmacovigilance_process.pv_process_sops)) {
                    const configResult = await manager.query(
                        `SELECT id FROM pv_process_configs
                         WHERE client_information_record_id = $1 AND deleted_at IS NULL
                         LIMIT 1`,
                        [clientRecordId],
                    );
                    const pvConfigId = configResult && configResult.length > 0 ? configResult[0].id : null;

                    if (pvConfigId) {
                        for (const sop of processConfigs.pharmacovigilance_process.pv_process_sops) {
                            if (!sop?.sop_number) {
                                continue;
                            }

                            const existingSop = await manager.query(
                                `SELECT id FROM sops
                                 WHERE sop_number = $1
                                   AND COALESCE(sop_revision, '') = COALESCE($2, '')
                                   AND deleted_at IS NULL
                                 LIMIT 1`,
                                [sop.sop_number, sop.sop_revision || null],
                            );

                            let sopId: string;
                            if (existingSop && existingSop.length > 0) {
                                sopId = existingSop[0].id;
                                await manager.query(
                                    `UPDATE sops
                                     SET sop_title = $1, updated_at = NOW()
                                     WHERE id = $2`,
                                    [sop.sop_title || null, sopId],
                                );
                            } else {
                                const inserted = await manager.query(
                                    `INSERT INTO sops (sop_number, sop_revision, sop_title, context)
                                     VALUES ($1, $2, $3, $4)
                                     RETURNING id`,
                                    [sop.sop_number, sop.sop_revision || null, sop.sop_title || null, 'PV'],
                                );
                                sopId = inserted[0].id;
                            }

                            const existingJoin = await manager.query(
                                `SELECT id, deleted_at FROM pv_process_config_sops
                                 WHERE pv_process_config_id = $1
                                   AND sop_id = $2
                                 LIMIT 1`,
                                [pvConfigId, sopId],
                            );

                            if (!existingJoin || existingJoin.length === 0) {
                                await manager.query(
                                    `INSERT INTO pv_process_config_sops (pv_process_config_id, sop_id)
                                     VALUES ($1, $2)`,
                                    [pvConfigId, sopId],
                                );
                            } else if (existingJoin[0].deleted_at) {
                                await manager.query(
                                    `UPDATE pv_process_config_sops
                                     SET deleted_at = NULL, updated_at = NOW()
                                     WHERE id = $1`,
                                    [existingJoin[0].id],
                                );
                            }
                        }
                    }
                }
            }

            if (processConfigs.recall_process) {
                let emergencyContact1Id: string | null = null;
                let emergencyContact2Id: string | null = null;
                let reportingToHcContactId: string | null = null;
                let followUpToHcContactId: string | null = null;

                const findContactId = async (contactName: string): Promise<string | null> => {
                    for (const [key, id] of contactMap.entries()) {
                        if (key.toLowerCase().includes(contactName.toLowerCase())) {
                            return id;
                        }
                    }
                    const result = await manager.query(
                        `SELECT id FROM contacts WHERE LOWER(full_name) = LOWER($1) AND deleted_at IS NULL LIMIT 1`,
                        [contactName],
                    );
                    return result && result.length > 0 ? result[0].id : null;
                };

                if (processConfigs.recall_process.emergency_contact_1_name) {
                    emergencyContact1Id = await findContactId(processConfigs.recall_process.emergency_contact_1_name);
                }
                if (processConfigs.recall_process.emergency_contact_2_name) {
                    emergencyContact2Id = await findContactId(processConfigs.recall_process.emergency_contact_2_name);
                }
                if (processConfigs.recall_process.reporting_to_hc_contact_name) {
                    reportingToHcContactId = await findContactId(processConfigs.recall_process.reporting_to_hc_contact_name);
                }
                if (processConfigs.recall_process.follow_up_to_hc_contact_name) {
                    followUpToHcContactId = await findContactId(processConfigs.recall_process.follow_up_to_hc_contact_name);
                }

                // Check if config exists
                const existing = await manager.query(
                    `SELECT id FROM recall_process_configs
                     WHERE client_information_record_id = $1 AND deleted_at IS NULL
                     LIMIT 1`,
                    [clientRecordId],
                );

                if (existing && existing.length > 0) {
                    await manager.query(
                        `UPDATE recall_process_configs
                         SET emergency_contact1_id = $1, emergency_contact2_id = $2,
                             reporting_to_hc_contact_id = $3, follow_up_to_hc_contact_id = $4,
                             notes = $5, updated_at = NOW()
                         WHERE id = $6`,
                        [
                            emergencyContact1Id,
                            emergencyContact2Id,
                            reportingToHcContactId,
                            followUpToHcContactId,
                            processConfigs.recall_process.notes || null,
                            existing[0].id,
                        ],
                    );
                } else {
                    await manager.query(
                        `INSERT INTO recall_process_configs
                         (client_information_record_id, emergency_contact1_id, emergency_contact2_id,
                          reporting_to_hc_contact_id, follow_up_to_hc_contact_id, notes)
                         VALUES ($1, $2, $3, $4, $5, $6)`,
                        [
                            clientRecordId,
                            emergencyContact1Id,
                            emergencyContact2Id,
                            reportingToHcContactId,
                            followUpToHcContactId,
                            processConfigs.recall_process.notes || null,
                        ],
                    );
                }

                if (processConfigs.recall_process.recall_process_sops && Array.isArray(processConfigs.recall_process.recall_process_sops)) {
                    const configResult = await manager.query(
                        `SELECT id FROM recall_process_configs
                         WHERE client_information_record_id = $1 AND deleted_at IS NULL
                         LIMIT 1`,
                        [clientRecordId],
                    );
                    const recallConfigId = configResult && configResult.length > 0 ? configResult[0].id : null;

                    if (recallConfigId) {
                        for (const sop of processConfigs.recall_process.recall_process_sops) {
                            if (!sop?.sop_number) {
                                continue;
                            }

                            const existingSop = await manager.query(
                                `SELECT id FROM sops
                                 WHERE sop_number = $1
                                   AND COALESCE(sop_revision, '') = COALESCE($2, '')
                                   AND deleted_at IS NULL
                                 LIMIT 1`,
                                [sop.sop_number, sop.sop_revision || null],
                            );

                            let sopId: string;
                            if (existingSop && existingSop.length > 0) {
                                sopId = existingSop[0].id;
                                await manager.query(
                                    `UPDATE sops
                                     SET sop_title = $1, updated_at = NOW()
                                     WHERE id = $2`,
                                    [sop.sop_title || null, sopId],
                                );
                            } else {
                                const inserted = await manager.query(
                                    `INSERT INTO sops (sop_number, sop_revision, sop_title, context)
                                     VALUES ($1, $2, $3, $4)
                                     RETURNING id`,
                                    [sop.sop_number, sop.sop_revision || null, sop.sop_title || null, 'Recall'],
                                );
                                sopId = inserted[0].id;
                            }

                            const existingJoin = await manager.query(
                                `SELECT id, deleted_at FROM recall_process_config_sops
                                 WHERE recall_process_config_id = $1
                                   AND sop_id = $2
                                 LIMIT 1`,
                                [recallConfigId, sopId],
                            );

                            if (!existingJoin || existingJoin.length === 0) {
                                await manager.query(
                                    `INSERT INTO recall_process_config_sops (recall_process_config_id, sop_id)
                                     VALUES ($1, $2)`,
                                    [recallConfigId, sopId],
                                );
                            } else if (existingJoin[0].deleted_at) {
                                await manager.query(
                                    `UPDATE recall_process_config_sops
                                     SET deleted_at = NULL, updated_at = NOW()
                                     WHERE id = $1`,
                                    [existingJoin[0].id],
                                );
                            }
                        }
                    }
                }
            }

            if (processConfigs.regulatory_details) {
                const existing = await manager.query(
                    `SELECT id FROM regulatory_details
                     WHERE client_information_record_id = $1 AND deleted_at IS NULL
                     LIMIT 1`,
                    [clientRecordId],
                );

                if (existing && existing.length > 0) {
                    await manager.query(
                        `UPDATE regulatory_details
                         SET qc_manages_product_life_cycle = $1,
                             qc_reviews_master_documents = $2,
                             qc_manages_del = $3,
                             comments = $4,
                             notes = $5,
                             updated_at = NOW()
                         WHERE id = $6`,
                        [
                            processConfigs.regulatory_details.qc_manages_product_life_cycle || false,
                            processConfigs.regulatory_details.qc_reviews_master_documents || false,
                            processConfigs.regulatory_details.qc_manages_del || false,
                            processConfigs.regulatory_details.comments || null,
                            processConfigs.regulatory_details.notes || null,
                            existing[0].id,
                        ],
                    );
                } else {
                    await manager.query(
                        `INSERT INTO regulatory_details
                         (client_information_record_id, qc_manages_product_life_cycle, qc_reviews_master_documents, qc_manages_del, comments, notes)
                         VALUES ($1, $2, $3, $4, $5, $6)`,
                        [
                            clientRecordId,
                            processConfigs.regulatory_details.qc_manages_product_life_cycle || false,
                            processConfigs.regulatory_details.qc_reviews_master_documents || false,
                            processConfigs.regulatory_details.qc_manages_del || false,
                            processConfigs.regulatory_details.comments || null,
                            processConfigs.regulatory_details.notes || null,
                        ],
                    );
                }
            }

            if (processConfigs.temp_excursion_post_release_process) {
                // Check if config exists
                const existing = await manager.query(
                    `SELECT id FROM temp_excursion_post_release_configs
                     WHERE client_information_record_id = $1 AND deleted_at IS NULL
                     LIMIT 1`,
                    [clientRecordId],
                );

                if (existing && existing.length > 0) {
                    await manager.query(
                        `UPDATE temp_excursion_post_release_configs
                         SET how_event_logged = $1, client_procedure_ref = $2,
                             client_qa_contact_email = $3, notes = $4, updated_at = NOW()
                         WHERE id = $5`,
                        [
                            processConfigs.temp_excursion_post_release_process.event_logging_method || null,
                            processConfigs.temp_excursion_post_release_process.client_procedure_ref || null,
                            processConfigs.temp_excursion_post_release_process.client_qa_contact_email || null,
                            processConfigs.temp_excursion_post_release_process.notes || null,
                            existing[0].id,
                        ],
                    );
                } else {
                    await manager.query(
                        `INSERT INTO temp_excursion_post_release_configs
                         (client_information_record_id, how_event_logged, client_procedure_ref,
                          client_qa_contact_email, notes)
                         VALUES ($1, $2, $3, $4, $5)`,
                        [
                            clientRecordId,
                            processConfigs.temp_excursion_post_release_process.event_logging_method || null,
                            processConfigs.temp_excursion_post_release_process.client_procedure_ref || null,
                            processConfigs.temp_excursion_post_release_process.client_qa_contact_email || null,
                            processConfigs.temp_excursion_post_release_process.notes || null,
                        ],
                    );
                }
            }

            if (processConfigs.returns_process) {
                // Check if config exists
                const existing = await manager.query(
                    `SELECT id FROM returns_process_configs
                     WHERE client_information_record_id = $1 AND deleted_at IS NULL
                     LIMIT 1`,
                    [clientRecordId],
                );

                if (existing && existing.length > 0) {
                    await manager.query(
                        `UPDATE returns_process_configs
                         SET has_no_return_policy = $1, no_return_policy_comments = $2,
                             uses_warehouse_returns_form = $3, warehouse_returns_form_comments = $4,
                             notes = $5, updated_at = NOW()
                         WHERE id = $6`,
                        [
                            processConfigs.returns_process.has_no_return_policy || false,
                            processConfigs.returns_process.no_return_policy_comments || null,
                            processConfigs.returns_process.uses_warehouse_returns_form || false,
                            processConfigs.returns_process.warehouse_returns_form_comments || null,
                            processConfigs.returns_process.notes || null,
                            existing[0].id,
                        ],
                    );
                } else {
                    await manager.query(
                        `INSERT INTO returns_process_configs
                         (client_information_record_id, has_no_return_policy, no_return_policy_comments,
                          uses_warehouse_returns_form, warehouse_returns_form_comments, notes)
                         VALUES ($1, $2, $3, $4, $5, $6)`,
                        [
                            clientRecordId,
                            processConfigs.returns_process.has_no_return_policy || false,
                            processConfigs.returns_process.no_return_policy_comments || null,
                            processConfigs.returns_process.uses_warehouse_returns_form || false,
                            processConfigs.returns_process.warehouse_returns_form_comments || null,
                            processConfigs.returns_process.notes || null,
                        ],
                    );
                }
            }

            if (processConfigs.destruction_process) {
                // Check if config exists
                const existing = await manager.query(
                    `SELECT id FROM destruction_process_configs
                     WHERE client_information_record_id = $1 AND deleted_at IS NULL
                     LIMIT 1`,
                    [clientRecordId],
                );

                if (existing && existing.length > 0) {
                    await manager.query(
                        `UPDATE destruction_process_configs
                         SET approved_by_qnc_only = $1,
                             approved_by_qnc_only_comments = $2,
                             approved_by_qnc_and_client = $3,
                             approved_by_qnc_and_client_comments = $4,
                             warehouse_damage_report_ref = $5,
                             short_dated_report_details = $6,
                             certificate_of_destruction_req = $7,
                             notes = $8,
                             updated_at = NOW()
                         WHERE id = $9`,
                        [
                            processConfigs.destruction_process.approved_by_qnc_only || false,
                            processConfigs.destruction_process.approved_by_qnc_only_comments || null,
                            processConfigs.destruction_process.approved_by_qnc_and_client || false,
                            processConfigs.destruction_process.approved_by_qnc_and_client_comments || null,
                            processConfigs.destruction_process.warehouse_damage_report_ref || null,
                            processConfigs.destruction_process.short_dated_report_details || null,
                            processConfigs.destruction_process.certificate_of_destruction_req || false,
                            processConfigs.destruction_process.notes || null,
                            existing[0].id,
                        ],
                    );
                } else {
                    await manager.query(
                        `INSERT INTO destruction_process_configs
                         (client_information_record_id, approved_by_qnc_only, approved_by_qnc_only_comments,
                          approved_by_qnc_and_client, approved_by_qnc_and_client_comments,
                          warehouse_damage_report_ref, short_dated_report_details, certificate_of_destruction_req, notes)
                         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
                        [
                            clientRecordId,
                            processConfigs.destruction_process.approved_by_qnc_only || false,
                            processConfigs.destruction_process.approved_by_qnc_only_comments || null,
                            processConfigs.destruction_process.approved_by_qnc_and_client || false,
                            processConfigs.destruction_process.approved_by_qnc_and_client_comments || null,
                            processConfigs.destruction_process.warehouse_damage_report_ref || null,
                            processConfigs.destruction_process.short_dated_report_details || null,
                            processConfigs.destruction_process.certificate_of_destruction_req || false,
                            processConfigs.destruction_process.notes || null,
                        ],
                    );
                }
            }
        } catch (error) {
            this.logger.error(`Failed to process configurations for client record ${clientRecordId}: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Helper: Process warehouse configurations
     * Links warehouses to the client organization
     */
    private async processWarehouseConfigurations(
        clientRecordId: string,
        warehouseConfigs: any[],
        clientOrgId: string | null,
        productMap: Map<string, string>,
        manager: any,
    ): Promise<void> {
        try {
            if (!clientOrgId) {
                this.logger.warn('Client organization ID not found, cannot link warehouses');
                return;
            }

            for (const warehouseConfig of warehouseConfigs) {
                // Check if warehouse detail exists by warehouse_name and client_information_record_id
                const existing = await manager.query(
                    `SELECT id FROM warehouse_details
                     WHERE client_information_record_id = $1
                     AND COALESCE(warehouse_name, '') = COALESCE($2, '')
                     AND deleted_at IS NULL
                     LIMIT 1`,
                    [clientRecordId, warehouseConfig.warehouse_organization_name || null],
                );

                let warehouseDetailId: string;
                if (existing && existing.length > 0) {
                    // Update existing warehouse
                    warehouseDetailId = existing[0].id;
                    await manager.query(
                        `UPDATE warehouse_details
                         SET organization_id = $1, warehouse_address = $2, client_importer_del_annex = $3,
                             has_own_qms = $4, uses_qnc_qms = $5, temp_monitoring_vendor = $6,
                             temp_monitoring_report_frequency = $7, temp_monitoring_automated_alerts = $8,
                             temp_monitoring_client_downloads = $9, temp_monitoring_self_inspection = $10,
                             sanitation_performed_by = $11, sanitation_self_inspection_freq = $12,
                             sanitation_self_inspection = $13, sanitation_client_downloads = $14,
                             pest_control_vendor = $15, pest_control_self_inspection_freq = $16,
                             pest_control_self_inspection = $17, pest_control_client_downloads = $18,
                             pest_control_automated_alerts = $19,
                             notes = $20, updated_at = NOW()
                         WHERE id = $21`,
                        [
                            clientOrgId,
                            warehouseConfig.warehouse_address || null,
                            warehouseConfig.on_client_del_annex || false,
                            warehouseConfig.has_own_qms || false,
                            warehouseConfig.uses_qnc_qms || false,
                            warehouseConfig.temperature_monitoring?.vendor || null,
                            warehouseConfig.temperature_monitoring?.report_frequency || null,
                            warehouseConfig.temperature_monitoring?.automated_reports || false,
                            warehouseConfig.temperature_monitoring?.client_sends || false,
                            warehouseConfig.temperature_monitoring?.self_inspection || false,
                            warehouseConfig.sanitation?.performed_by || null,
                            warehouseConfig.sanitation?.self_inspection_frequency || null,
                            warehouseConfig.sanitation?.self_inspection || false,
                            warehouseConfig.sanitation?.client_sends || false,
                            warehouseConfig.pest_control?.vendor || null,
                            warehouseConfig.pest_control?.self_inspection_frequency || null,
                            warehouseConfig.pest_control?.self_inspection || false,
                            warehouseConfig.pest_control?.client_sends || false,
                            warehouseConfig.pest_control?.automated_reports || false,
                            warehouseConfig.notes || null,
                            warehouseDetailId,
                        ],
                    );
                } else {
                    // Insert new warehouse
                    const warehouseResult = await manager.query(
                        `INSERT INTO warehouse_details
                         (client_information_record_id, organization_id, warehouse_name, warehouse_address, client_importer_del_annex,
                          has_own_qms, uses_qnc_qms, temp_monitoring_vendor, temp_monitoring_report_frequency,
                          temp_monitoring_automated_alerts, temp_monitoring_client_downloads, temp_monitoring_self_inspection,
                          sanitation_performed_by, sanitation_self_inspection_freq, sanitation_self_inspection, sanitation_client_downloads,
                          pest_control_vendor, pest_control_self_inspection_freq, pest_control_self_inspection, pest_control_client_downloads,
                          pest_control_automated_alerts, notes)
                         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
                         RETURNING id`,
                        [
                            clientRecordId,
                            clientOrgId,
                            warehouseConfig.warehouse_organization_name || null,
                            warehouseConfig.warehouse_address || null,
                            warehouseConfig.on_client_del_annex || false,
                            warehouseConfig.has_own_qms || false,
                            warehouseConfig.uses_qnc_qms || false,
                            warehouseConfig.temperature_monitoring?.vendor || null,
                            warehouseConfig.temperature_monitoring?.report_frequency || null,
                            warehouseConfig.temperature_monitoring?.automated_reports || false,
                            warehouseConfig.temperature_monitoring?.client_sends || false,
                            warehouseConfig.temperature_monitoring?.self_inspection || false,
                            warehouseConfig.sanitation?.performed_by || null,
                            warehouseConfig.sanitation?.self_inspection_frequency || null,
                            warehouseConfig.sanitation?.self_inspection || false,
                            warehouseConfig.sanitation?.client_sends || false,
                            warehouseConfig.pest_control?.vendor || null,
                            warehouseConfig.pest_control?.self_inspection_frequency || null,
                            warehouseConfig.pest_control?.self_inspection || false,
                            warehouseConfig.pest_control?.client_sends || false,
                            warehouseConfig.pest_control?.automated_reports || false,
                            warehouseConfig.notes || null,
                        ],
                    );
                    warehouseDetailId = warehouseResult[0].id;
                }

                if (warehouseConfig.contacts && Array.isArray(warehouseConfig.contacts)) {
                    for (const contact of warehouseConfig.contacts) {
                        const contactId = await this.processContact(contact, manager);
                        if (!contactId) {
                            continue;
                        }

                        const warehouseEntityType = EntityType.WAREHOUSE;

                        const existingRel = await manager.query(
                            `SELECT id FROM entity_contacts
                             WHERE entity_id = $1 AND entity_type = $2 AND contact_id = $3 AND COALESCE(role_description, '') = COALESCE($4, '')
                             AND deleted_at IS NULL
                             LIMIT 1`,
                            [warehouseDetailId, warehouseEntityType, contactId, contact.role_description || null],
                        );

                        if (!existingRel || existingRel.length === 0) {
                            await manager.query(
                                `INSERT INTO entity_contacts (entity_id, entity_type, contact_id, role_description, context)
                                 VALUES ($1, $2, $3, $4, $5)`,
                                [
                                    warehouseDetailId,
                                    warehouseEntityType,
                                    contactId,
                                    contact.role_description || null,
                                    'Warehouse Contact',
                                ],
                            );
                        }
                    }
                }

                if (warehouseConfig.sops && Array.isArray(warehouseConfig.sops)) {
                    for (const sop of warehouseConfig.sops) {
                        if (sop.sop_number) {
                            // Check if SOP exists
                            const existing = await manager.query(
                                `SELECT id FROM sops
                                 WHERE warehouse_detail_id = $1 AND sop_number = $2 AND deleted_at IS NULL
                                 LIMIT 1`,
                                [warehouseDetailId, sop.sop_number],
                            );

                            if (existing && existing.length > 0) {
                                await manager.query(
                                    `UPDATE sops
                                     SET sop_revision = $1, sop_title = $2, context = $3, qnc_sop = $4, updated_at = NOW()
                                     WHERE id = $5`,
                                    [
                                        sop.sop_revision || null,
                                        sop.sop_title || null,
                                        sop.context || null,
                                        sop.qnc_sop || false,
                                        existing[0].id,
                                    ],
                                );
                            } else {
                                await manager.query(
                                    `INSERT INTO sops (warehouse_detail_id, sop_number, sop_revision, sop_title, context, qnc_sop)
                                     VALUES ($1, $2, $3, $4, $5, $6)`,
                                    [
                                        warehouseDetailId,
                                        sop.sop_number,
                                        sop.sop_revision || null,
                                        sop.sop_title || null,
                                        sop.context || null,
                                        sop.qnc_sop || false,
                                    ],
                                );
                            }
                        }
                    }
                }

                if (warehouseConfig.product_management) {
                    const storageCapabilities = warehouseConfig.product_management.storage_capabilities || [];
                    const hasAmbient15_30C = storageCapabilities.some((cap: string) =>
                        cap.toLowerCase().includes('ambient 15-30') || cap.toLowerCase().includes('ambient 15-30°c')
                    );
                    const hasAmbient15_25C = storageCapabilities.some((cap: string) =>
                        cap.toLowerCase().includes('ambient 15-25') || cap.toLowerCase().includes('ambient 15-25°c')
                    );
                    const hasColdChain2_8C = storageCapabilities.some((cap: string) =>
                        cap.toLowerCase().includes('cold chain 2-8') || cap.toLowerCase().includes('cold chain 2-8°c') ||
                        cap.toLowerCase().includes('2-8°c') || cap.toLowerCase().includes('2-8 c')
                    );
                    const hasAerosolCage = storageCapabilities.some((cap: string) =>
                        cap.toLowerCase().includes('aerosol')
                    );
                    const hasControlledDrugCage = storageCapabilities.some((cap: string) =>
                        cap.toLowerCase().includes('controlled drug') || cap.toLowerCase().includes('controlled')
                    );

                    // Check if warehouse product management exists
                    const existing = await manager.query(
                        `SELECT id FROM warehouse_product_management
                         WHERE warehouse_detail_id = $1 AND deleted_at IS NULL
                         LIMIT 1`,
                        [warehouseDetailId],
                    );

                    if (existing && existing.length > 0) {
                        await manager.query(
                            `UPDATE warehouse_product_management
                             SET status_control_primary = $1, wms_system_name = $2, placard_control_ref = $3,
                                 new_product_setup_process = $4, storage_ambient15_30_c = $5, storage_ambient15_25_c = $6,
                                 storage_cold_chain2_8_c = $7, storage_aerosol_cage = $8, storage_controlled_drug_cage = $9,
                                 product_tracking_unit = $10, wms_screenshot_on_receipt = $11,
                                 wms_screenshot_on_disposition = $12, updated_at = NOW()
                             WHERE id = $13`,
                            [
                                warehouseConfig.product_management.status_control_primary || null,
                                warehouseConfig.product_management.wms_system_name || null,
                                warehouseConfig.product_management.placard_control_ref || null,
                                warehouseConfig.product_management.new_product_setup_process || null,
                                hasAmbient15_30C,
                                hasAmbient15_25C,
                                hasColdChain2_8C,
                                hasAerosolCage,
                                hasControlledDrugCage,
                                warehouseConfig.product_management.product_tracking_unit || null,
                                warehouseConfig.product_management.wms_screenshot_on_receipt || false,
                                warehouseConfig.product_management.wms_screenshot_on_disposition || false,
                                existing[0].id,
                            ],
                        );
                    } else {
                        await manager.query(
                            `INSERT INTO warehouse_product_management
                             (warehouse_detail_id, status_control_primary, wms_system_name, placard_control_ref,
                              new_product_setup_process, storage_ambient15_30_c, storage_ambient15_25_c,
                              storage_cold_chain2_8_c, storage_aerosol_cage, storage_controlled_drug_cage,
                              product_tracking_unit, wms_screenshot_on_receipt, wms_screenshot_on_disposition)
                             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
                            [
                                warehouseDetailId,
                                warehouseConfig.product_management.status_control_primary || null,
                                warehouseConfig.product_management.wms_system_name || null,
                                warehouseConfig.product_management.placard_control_ref || null,
                                warehouseConfig.product_management.new_product_setup_process || null,
                                hasAmbient15_30C,
                                hasAmbient15_25C,
                                hasColdChain2_8C,
                                hasAerosolCage,
                                hasControlledDrugCage,
                                warehouseConfig.product_management.product_tracking_unit || null,
                                warehouseConfig.product_management.wms_screenshot_on_receipt || false,
                                warehouseConfig.product_management.wms_screenshot_on_disposition || false,
                            ],
                        );
                    }
                }

                if (warehouseConfig.medical_device_process) {
                    const medicalDeviceProcess = warehouseConfig.medical_device_process;

                    if (Array.isArray(medicalDeviceProcess.device_classes)) {
                        const notes = medicalDeviceProcess.notes || null;

                        for (const deviceClassConfig of medicalDeviceProcess.device_classes) {
                            if (!deviceClassConfig?.class_name) {
                                continue;
                            }

                            const deviceClass = deviceClassConfig.class_name;

                            const existing = await manager.query(
                                `SELECT id FROM medical_device_release_configs
                                 WHERE client_information_record_id = $1
                                   AND device_class = $2
                                   AND deleted_at IS NULL
                                 LIMIT 1`,
                                [clientRecordId, deviceClass],
                            );

                            if (existing && existing.length > 0) {
                                await manager.query(
                                    `UPDATE medical_device_release_configs
                                     SET received_into_quarantine = $1,
                                         verification_by_qc_required = $2,
                                         destruction_approved_by_qc = $3,
                                         notes = $4,
                                         updated_at = NOW()
                                     WHERE id = $5`,
                                    [
                                        deviceClassConfig.received_into_quarantine || false,
                                        deviceClassConfig.verification_by_qc_required || false,
                                        deviceClassConfig.destruction_approved_by_qc || false,
                                        notes,
                                        existing[0].id,
                                    ],
                                );
                            } else {
                                await manager.query(
                                    `INSERT INTO medical_device_release_configs
                                     (client_information_record_id, device_class,
                                      received_into_quarantine, verification_by_qc_required, destruction_approved_by_qc, notes)
                                     VALUES ($1, $2, $3, $4, $5, $6)`,
                                    [
                                        clientRecordId,
                                        deviceClass,
                                        deviceClassConfig.received_into_quarantine || false,
                                        deviceClassConfig.verification_by_qc_required || false,
                                        deviceClassConfig.destruction_approved_by_qc || false,
                                        notes,
                                    ],
                                );
                            }
                        }
                    }
                }

                if (warehouseConfig.inbound_shipping_processes && Array.isArray(warehouseConfig.inbound_shipping_processes)) {
                    this.logger.log(`Processing ${warehouseConfig.inbound_shipping_processes.length} inbound shipping processes for warehouse ${warehouseDetailId}`);

                    for (const inbound of warehouseConfig.inbound_shipping_processes) {
                        const productId = productMap.get(inbound.product_name);
                        this.logger.log(`Inbound shipping process: ${JSON.stringify(inbound)}`);

                        // Check if shipping config exists
                        const existing = await manager.query(
                            `SELECT id FROM shipping_process_configs
                             WHERE warehouse_detail_id = $1 AND direction = $2
                             AND (product_id = $3 OR (product_id IS NULL AND $3 IS NULL))
                             AND deleted_at IS NULL
                             LIMIT 1`,
                            [warehouseDetailId, 'INBOUND', productId || null],
                        );

                        if (existing && existing.length > 0) {
                            await manager.query(
                                `UPDATE shipping_process_configs
                                 SET controlled_temp_shipping_used = $1, 
                                     container_or_vehicle_type = $2, 
                                     temp_data_loggers_used = $3,
                                     logger_type = $4,
                                     logger_location = $5,
                                     heated_service_required = $6,
                                     heated_service_date_range = $7,
                                     protect_from_freezing_required = $8,
                                     transportation_provider_name = $9,
                                     notes = $10,
                                     updated_at = NOW()
                                 WHERE id = $11`,
                                [
                                    inbound.is_controlled_temp_shipping_used || false,
                                    inbound.controlled_temp_shipping_container_type || null,
                                    inbound.is_temp_data_loggers_used || false,
                                    inbound.temp_data_loggers_type || null,
                                    inbound.temp_data_loggers_location || null,
                                    inbound.heated_service_required || false,
                                    inbound.heated_service_date_range || null,
                                    inbound.protect_from_freezing_required || false,
                                    inbound.transportation_provider_name || null,
                                    inbound.temp_data_loggers_notes || null,
                                    existing[0].id,
                                ],
                            );
                        } else {
                            await manager.query(
                                `INSERT INTO shipping_process_configs
                                 (warehouse_detail_id, product_id, direction, controlled_temp_shipping_used, 
                                  container_or_vehicle_type, temp_data_loggers_used, logger_type, logger_location,
                                  heated_service_required, heated_service_date_range, protect_from_freezing_required,
                                  transportation_provider_name, notes)
                                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
                                [
                                    warehouseDetailId,
                                    productId,
                                    'INBOUND',
                                    inbound.is_controlled_temp_shipping_used || false,
                                    inbound.controlled_temp_shipping_container_type || null,
                                    inbound.is_temp_data_loggers_used || false,
                                    inbound.temp_data_loggers_type || null,
                                    inbound.temp_data_loggers_location || null,
                                    inbound.heated_service_required || false,
                                    inbound.heated_service_date_range || null,
                                    inbound.protect_from_freezing_required || false,
                                    inbound.transportation_provider_name || null,
                                    inbound.temp_data_loggers_notes || null,
                                ],
                            );
                        }
                    }
                }

                if (warehouseConfig.outbound_shipping_process) {
                    this.logger.log(`Processing outbound shipping for warehouse ${warehouseDetailId}: ${JSON.stringify(warehouseConfig.outbound_shipping_process)}`);

                    // Check if shipping config exists
                    const existing = await manager.query(
                        `SELECT id FROM shipping_process_configs
                         WHERE warehouse_detail_id = $1 AND direction = $2
                         AND product_id IS NULL
                         AND deleted_at IS NULL
                         LIMIT 1`,
                        [warehouseDetailId, 'OUTBOUND'],
                    );

                    this.logger.log(`Outbound shipping - existing record: ${existing.length > 0 ? 'found' : 'not found'}`);

                    if (existing && existing.length > 0) {
                        await manager.query(
                            `UPDATE shipping_process_configs
                             SET controlled_temp_shipping_used = $1, 
                                 container_or_vehicle_type = $2,
                                 heated_service_required = $3,
                                 heated_service_date_range = $4,
                                 protect_from_freezing_required = $5,
                                 transportation_provider_name = $6,
                                 notes = $7,
                                 updated_at = NOW()
                             WHERE id = $8`,
                            [
                                warehouseConfig.outbound_shipping_process.is_controlled_temp_shipping_used || false,
                                warehouseConfig.outbound_shipping_process.controlled_temp_shipping_container_type || null,
                                warehouseConfig.outbound_shipping_process.heated_service_required || false,
                                warehouseConfig.outbound_shipping_process.heated_service_date_range || null,
                                warehouseConfig.outbound_shipping_process.protect_from_freezing_required || false,
                                warehouseConfig.outbound_shipping_process.transportation_provider_name || null,
                                warehouseConfig.outbound_shipping_process.comments || warehouseConfig.outbound_shipping_process.temp_data_loggers_notes || null,
                                existing[0].id,
                            ],
                        );
                    } else {
                        const result = await manager.query(
                            `INSERT INTO shipping_process_configs
                             (warehouse_detail_id, direction, controlled_temp_shipping_used, container_or_vehicle_type,
                              heated_service_required, heated_service_date_range, protect_from_freezing_required,
                              transportation_provider_name, notes)
                             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                             RETURNING id`,
                            [
                                warehouseDetailId,
                                'OUTBOUND',
                                warehouseConfig.outbound_shipping_process.is_controlled_temp_shipping_used || false,
                                warehouseConfig.outbound_shipping_process.controlled_temp_shipping_container_type || null,
                                warehouseConfig.outbound_shipping_process.heated_service_required || false,
                                warehouseConfig.outbound_shipping_process.heated_service_date_range || null,
                                warehouseConfig.outbound_shipping_process.protect_from_freezing_required || false,
                                warehouseConfig.outbound_shipping_process.transportation_provider_name || null,
                                warehouseConfig.outbound_shipping_process.comments || warehouseConfig.outbound_shipping_process.temp_data_loggers_notes || null,
                            ],
                        );
                        this.logger.log(`Outbound shipping config created with ID: ${result[0]?.id}`);
                    }
                } else {
                    this.logger.log(`No outbound_shipping_process found for warehouse ${warehouseDetailId}`);
                }
            }
        } catch (error) {
            this.logger.error(`Failed to process warehouse configurations for client record ${clientRecordId}: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Helper: Process document approval
     */
    private async processDocumentApproval(clientRecordId: string, approvalData: any, manager: any): Promise<void> {
        try {
            // Check if document approval exists
            const existing = await manager.query(
                `SELECT id FROM client_information_record_document_approvals
                 WHERE client_information_record_id = $1
                 LIMIT 1`,
                [clientRecordId],
            );

            if (existing && existing.length > 0) {
                await manager.query(
                    `UPDATE client_information_record_document_approvals
                     SET signer_name = $1, signing_time = $2, signing_reason = $3, updated_at = NOW()
                     WHERE id = $4`,
                    [
                        approvalData.signer_name || null,
                        approvalData.signing_time ? new Date(approvalData.signing_time) : null,
                        approvalData.signing_reason || null,
                        existing[0].id,
                    ],
                );
            } else {
                await manager.query(
                    `INSERT INTO client_information_record_document_approvals
                     (client_information_record_id, signer_name, signing_time, signing_reason)
                     VALUES ($1, $2, $3, $4)`,
                    [
                        clientRecordId,
                        approvalData.signer_name || null,
                        approvalData.signing_time ? new Date(approvalData.signing_time) : null,
                        approvalData.signing_reason || null,
                    ],
                );
            }
        } catch (error) {
            this.logger.error(`Failed to process document approval for client record ${clientRecordId}: ${error.message}`, error.stack);
            throw error;
        }
    }

    private async fetchDocumentByMlJobId(recordId: string, mlJobId: string, manager: any): Promise<any> {
        const documents = await manager.query(
            `SELECT filename, storage_uri
             FROM cir_documents
             WHERE ml_job_id = $1
             AND client_information_record_id = $2
               AND deleted_at IS NULL
               AND ml_job_status = 'PENDING'
             LIMIT 1`,
            [mlJobId, recordId],
        );

        if (documents && documents.length > 0) {
            return {
                filename: documents[0].filename,
                storageUri: documents[0].storage_uri,
            };
        }

        return null;
    }


    private async trackVersionChanges(
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
        manager: any,
        oldDataOverride?: any,
        mlJobId?: string,
        comment?: string,
    ): Promise<void> {
        try {
            if (!oldDataOverride) {
                this.logger.warn(`No old data provided for change tracking for record ${recordId}`);
                return;
            }

            const oldData = oldDataOverride;


            const newDocument = mlJobId ? await this.fetchDocumentByMlJobId(recordId, mlJobId, manager) : null;

            const newDataObj = await this.fetchCompleteRecordData(recordId, manager);

            if (!newDataObj) {
                this.logger.warn(`Record not found for change tracking: ${recordId}`);
                return;
            }

            newDataObj.document = newDocument;

            oldData.document = { filename: undefined, storageUri: undefined };

            this.logger.log(`Comparing old and new data for version ${versionMajor}.${versionMinor}`);

            await this.cirVersioningService.trackChanges(
                recordId,
                oldData,
                newDataObj,
                versionMajor,
                versionMinor,
                userId || 'system',
                manager,
                comment,
            );

            this.logger.log(`Successfully tracked changes for version ${versionMajor}.${versionMinor}`);
        } catch (error) {
            this.logger.error(`Failed to track version changes: ${error.message}`, error.stack);

        }
    }


    private async fetchCompleteRecordData(recordId: string, manager: any): Promise<any> {
        const recordResult = await manager.query(
            `SELECT * FROM client_information_records WHERE id = $1`,
            [recordId],
        );

        if (!recordResult || recordResult.length === 0) {
            return null;
        }

        const record = recordResult[0];

        const generalOverview = await manager.query(
            `SELECT overview_type FROM client_information_record_general_overview WHERE client_information_record_id = $1`,
            [recordId],
        );

        const licensableActivities = await manager.query(
            `SELECT activity_type FROM client_information_record_licensable_activities WHERE client_information_record_id = $1`,
            [recordId],
        );

        const productStorage = await manager.query(
            `SELECT storage_type FROM client_information_record_product_storage WHERE client_information_record_id = $1`,
            [recordId],
        );

        const regulatoryDetails = await manager.query(
            `SELECT * FROM regulatory_details WHERE client_information_record_id = $1 AND deleted_at IS NULL LIMIT 1`,
            [recordId],
        );

        const organizations = await manager.query(
            `SELECT cro.id, cro.organization_id,
                    o.organization_name, o.organization_type,
                    o.address,
                    o.del_number, o.has_del,
                    o.nhp_site_licence, o.has_nhp_site_licence,
                    o.mdel_number, o.has_mdel,
                    o.dealers_licence, o.has_dealers_licence,
                    o.is_license_available,
                    o.testing_service_api, o.testing_service_id, o.testing_service_confirmatory,
                    o.special_lab_notes,
                    o.lot_release_blocked_until_confirmatory,
                    o.lot_release_comments,
                    o.is_mra,
                    o.sample_retention_annex,
                    o.sample_retention_comments,
                    o.notes
             FROM client_information_record_organizations cro
             JOIN organizations o ON cro.organization_id = o.id
             WHERE cro.client_information_record_id = $1`,
            [recordId],
        );

        const products = await manager.query(
            `SELECT crp.id, crp.product_id, p.product_name, p.alternate_name, p.mah_organization_id, o.organization_name as mah_name
             FROM client_information_record_products crp
             JOIN products p ON crp.product_id = p.id
             LEFT JOIN organizations o ON p.mah_organization_id = o.id
             WHERE crp.client_information_record_id = $1`,
            [recordId],
        );

        const contacts = await manager.query(
            `SELECT ec.id, ec.contact_id, ec.role_description, c.full_name, c.position_title, c.email, c.phone
             FROM entity_contacts ec
             JOIN contacts c ON ec.contact_id = c.id
             WHERE ec.entity_id = $1 AND ec.entity_type = $2 AND ec.deleted_at IS NULL`,
            [recordId, EntityType.CLIENT_RECORD],
        );

        const organizationContacts = await manager.query(
            `SELECT ec.id, ec.contact_id, ec.role_description, c.full_name, c.position_title, c.email, c.phone,
                    o.id AS organization_id, o.organization_name
             FROM client_information_record_organizations cro
             JOIN organizations o ON cro.organization_id = o.id
             JOIN entity_contacts ec ON ec.entity_id = o.id AND ec.entity_type = $2 AND ec.deleted_at IS NULL
             JOIN contacts c ON ec.contact_id = c.id
             WHERE cro.client_information_record_id = $1`,
            [recordId, EntityType.ORGANIZATION],
        );

        const documentApprovals = await manager.query(
            `SELECT * FROM client_information_record_document_approvals WHERE client_information_record_id = $1 AND deleted_at IS NULL`,
            [recordId],
        );
        const dispositionConfig = await manager.query(
            `SELECT * FROM disposition_process_configs WHERE client_information_record_id = $1 AND deleted_at IS NULL`,
            [recordId],
        );
        const complaintsConfig = await manager.query(
            `SELECT cpc.*,
                    o.organization_name as intake_report_organization_name
             FROM complaints_process_configs cpc
             LEFT JOIN organizations o ON cpc.intake_report_organization_id = o.id
             WHERE cpc.client_information_record_id = $1 AND cpc.deleted_at IS NULL`,
            [recordId],
        );
        const pvConfig = await manager.query(
            `SELECT ppc.*,
                    ao.organization_name as ae_assessment_organization_name
             FROM pv_process_configs ppc
             LEFT JOIN organizations ao ON ppc.ae_assessment_organization_id = ao.id
             WHERE ppc.client_information_record_id = $1 AND ppc.deleted_at IS NULL`,
            [recordId],
        );
        const recallConfig = await manager.query(
            `SELECT rpc.*,
                    c1.full_name as emergency_contact1_full_name,
                    c1.position_title as emergency_contact1_position_title,
                    c1.email as emergency_contact1_email,
                    c2.full_name as emergency_contact2_full_name,
                    c2.position_title as emergency_contact2_position_title,
                    c2.email as emergency_contact2_email,
                    c3.full_name as reporting_to_hc_contact_full_name,
                    c3.position_title as reporting_to_hc_contact_position_title,
                    c3.email as reporting_to_hc_contact_email,
                    c4.full_name as follow_up_to_hc_contact_full_name,
                    c4.position_title as follow_up_to_hc_contact_position_title,
                    c4.email as follow_up_to_hc_contact_email
             FROM recall_process_configs rpc
             LEFT JOIN contacts c1 ON rpc.emergency_contact1_id = c1.id
             LEFT JOIN contacts c2 ON rpc.emergency_contact2_id = c2.id
             LEFT JOIN contacts c3 ON rpc.reporting_to_hc_contact_id = c3.id
             LEFT JOIN contacts c4 ON rpc.follow_up_to_hc_contact_id = c4.id
             WHERE rpc.client_information_record_id = $1 AND rpc.deleted_at IS NULL`,
            [recordId],
        );
        const returnsConfig = await manager.query(
            `SELECT * FROM returns_process_configs WHERE client_information_record_id = $1 AND deleted_at IS NULL`,
            [recordId],
        );
        const destructionConfig = await manager.query(
            `SELECT * FROM destruction_process_configs WHERE client_information_record_id = $1 AND deleted_at IS NULL`,
            [recordId],
        );
        const tempExcursionConfig = await manager.query(
            `SELECT tec.*,
                    o.organization_name as intake_organization_name
             FROM temp_excursion_post_release_configs tec
             LEFT JOIN organizations o ON tec.intake_organization_id = o.id
             WHERE tec.client_information_record_id = $1 AND tec.deleted_at IS NULL`,
            [recordId],
        );
        const hcLotReleaseConfig = await manager.query(
            `SELECT hlrc.*,
                    p.product_name as product_name
             FROM hc_lot_release_configs hlrc
             LEFT JOIN products p ON hlrc.product_id = p.id
             WHERE hlrc.client_information_record_id = $1 AND hlrc.deleted_at IS NULL`,
            [recordId],
        );
        const medicalDeviceReleaseConfig = await manager.query(
            `SELECT * FROM medical_device_release_configs WHERE client_information_record_id = $1 AND deleted_at IS NULL`,
            [recordId],
        );
        const mandatoryProblemReportingConfig = await manager.query(
            `SELECT * FROM mandatory_problem_reporting_configs WHERE client_information_record_id = $1 AND deleted_at IS NULL`,
            [recordId],
        );

        const warehouse = await manager.query(
            `SELECT wd.*,
                    o.organization_name as organization_name
             FROM warehouse_details wd
             LEFT JOIN organizations o ON wd.organization_id = o.id
             WHERE wd.client_information_record_id = $1 AND wd.deleted_at IS NULL`,
            [recordId],
        );

        let warehouseProductManagement = null;
        if (warehouse && warehouse.length > 0) {
            const warehousePM = await manager.query(
                `SELECT * FROM warehouse_product_management WHERE warehouse_detail_id = $1`,
                [warehouse[0].id],
            );
            warehouseProductManagement = warehousePM[0] || null;
        }

        let sops: any[] = [];
        if (warehouse && warehouse.length > 0) {
            const warehouseDetailIds = warehouse
                .map((w: any) => w?.id)
                .filter((id: any) => typeof id === 'string' && id.length > 0);

            if (warehouseDetailIds.length > 0) {
                sops = await manager.query(
                    `SELECT * FROM sops
                     WHERE warehouse_detail_id = ANY($1::uuid[]) AND deleted_at IS NULL`,
                    [warehouseDetailIds],
                );
            }
        }

        const primaryWarehouse = warehouse?.[0] || null;
        const primaryWarehouseWithSops = primaryWarehouse
            ? {
                ...primaryWarehouse,
                sops: (sops || []).filter((sop: any) => sop?.warehouse_detail_id === primaryWarehouse.id),
            }
            : null;

        return {
            clientName: record.client_name,
            clientAddress: record.client_address,
            clientWebsite: record.client_website,
            mahHolder: record.mah_holder,
            asOfDate: record.as_of_date,
            servicesProvidedByQc: record.services_provided_by_qc,
            generalOverviewNotes: record.general_overview_notes,
            documentControlToClient: record.document_control_to_client,
            sopTrainingProvided: record.sop_training_provided,
            sopTrainingDeliveryElectronically: record.sop_training_delivery_electronically,
            sopTrainingDeliveryOnsite: record.sop_training_delivery_onsite,
            sopTrainingArrangedBy: record.sop_training_arranged_by,
            gmpTrainingProvided: record.gmp_training_provided,
            gmpTrainingDeliveryOnsite: record.gmp_training_delivery_onsite,
            gmpTrainingDeliveryElectronically: record.gmp_training_delivery_electronically,
            gmpTrainingArrangedBy: record.gmp_training_arranged_by,
            generalOverview: generalOverview.map((row: any) => row.overview_type),
            licensableActivities: licensableActivities.map((row: any) => row.activity_type),
            productStorageConfigs: productStorage.map((row: any) => row.storage_type),
            regulatoryDetails: regulatoryDetails?.[0] || null,
            clientQualityManualReferenceNumber: record.client_quality_manual_reference_number,
            organizations: organizations.map((row: any) => ({
                id: row.organization_id,
                name: row.organization_name,
                type: row.organization_type,
                address: row.address,
                del_number: row.del_number,
                has_del: row.has_del,
                nhp_site_licence: row.nhp_site_licence,
                has_nhp_site_licence: row.has_nhp_site_licence,
                mdel_number: row.mdel_number,
                has_mdel: row.has_mdel,
                dealers_licence: row.dealers_licence,
                has_dealers_licence: row.has_dealers_licence,
                is_license_available: row.is_license_available,
                testing_service_api: row.testing_service_api,
                testing_service_id: row.testing_service_id,
                testing_service_confirmatory: row.testing_service_confirmatory,
                special_lab_notes: row.special_lab_notes,
                lot_release_blocked_until_confirmatory: row.lot_release_blocked_until_confirmatory,
                lot_release_comments: row.lot_release_comments,
                is_mra: row.is_mra,
                sample_retention_annex: row.sample_retention_annex,
                sample_retention_comments: row.sample_retention_comments,
                notes: row.notes,
            })),
            products: products.map((row: any) => ({
                id: row.product_id,
                name: row.product_name,
                alternateName: row.alternate_name,
                mahOrganizationId: row.mah_organization_id,
                mahName: row.mah_name,
            })),
            contacts: Array.from(
                new Map(
                    [...contacts, ...organizationContacts].map((row: any) => [
                        row.contact_id,
                        {
                            id: row.contact_id,
                            fullName: row.full_name,
                            positionTitle: row.position_title,
                            email: row.email,
                            phone: row.phone,
                            roleDescription: row.role_description,
                            organizationId: row.organization_id,
                            organizationName: row.organization_name,
                        },
                    ]),
                ).values(),
            ),
            documentApprovals: documentApprovals.map((row: any) => ({
                signerName: row.signer_name,
                signedBy: row.signed_by,
                signingReason: row.signing_reason,
                signingTime: row.signing_time,
                signatureHash: row.signature_hash
            })),
            processConfigs: {
                disposition: dispositionConfig || null,
                complaints: complaintsConfig || null,
                pv: pvConfig || null,
                recall: recallConfig || null,
                returns: returnsConfig || null,
                destruction: destructionConfig || null,
                tempExcursion: tempExcursionConfig || null,
                hcLotRelease: hcLotReleaseConfig || null,
                medicalDeviceRelease: medicalDeviceReleaseConfig || null,
                mandatoryProblemReporting: mandatoryProblemReportingConfig || null,
            },
            warehouse: primaryWarehouseWithSops,
            warehouseProductManagement: warehouseProductManagement,
        };
    }


    private normalizeOldArrayData(
        data: any[],
        propertyName: 'overviewType' | 'activityType' | 'storageType',
    ): any[] {
        return (data || []).map((item: any) => {
            const snakeCaseKey = propertyName === 'overviewType' ? 'overview_type'
                : propertyName === 'activityType' ? 'activity_type'
                    : 'storage_type';
            return {
                [propertyName]: item[propertyName] || item[snakeCaseKey],
            };
        });
    }


    private normalizeNewArrayData(
        requestData: any[] | undefined,
        fallbackData: any[],
        propertyName: 'overviewType' | 'activityType' | 'storageType',
    ): any[] {
        if (requestData === undefined) {
            return this.normalizeOldArrayData(fallbackData, propertyName);
        }

        if (Array.isArray(requestData) && requestData.length > 0 && typeof requestData[0] === 'string') {
            return requestData.map((type: any) => ({
                [propertyName]: type,
            }));
        }

        return this.normalizeOldArrayData(requestData, propertyName);
    }

    private async trackArrayPropertyChanges(
        changes: any[],
        oldData: any[],
        newData: any[],
        fieldName: string,
        fieldLabel: string,
        category: ChangeCategory,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | undefined,
    ): Promise<void> {
        await this.cirVersioningService['trackArrayChanges'](
            changes,
            oldData,
            newData,
            fieldName,
            fieldLabel,
            category,
            recordId,
            versionMajor,
            versionMinor,
            userId,
        );
    }


    private async handleBasicInformationUpdate(
        id: string,
        clientRecord: ClientInformationRecordEntity,
        bulkData: any,
        queryRunner: any,
    ): Promise<void> {
        if (!bulkData.basicInformation) return;

        const { generalOverview, licensableActivities, productStorageConfigs, ...basicData } = bulkData.basicInformation;

        if (basicData.documentNumber && basicData.documentNumber !== clientRecord.documentNumber) {
            const exists = await this.isDuplicateDocumentNumber(basicData.documentNumber, id);
            if (exists) {
                throw new ConflictException(`Document number "${basicData.documentNumber}" already exists`);
            }
        }

        Object.assign(clientRecord, basicData);
        await queryRunner.manager.save(clientRecord);

        if (generalOverview !== undefined) {
            await this.updateGeneralOverview(id, generalOverview);
        }
        if (licensableActivities !== undefined) {
            await this.updateLicensableActivities(id, licensableActivities);
        }
        if (productStorageConfigs !== undefined) {
            await this.updateProductStorageConfigs(id, productStorageConfigs);
        }
    }

    private async handleOrganizationOperations(id: string, bulkData: any): Promise<void> {
        if (!bulkData.organizations) return;

        if (bulkData.organizations.associate && Array.isArray(bulkData.organizations.associate)) {
            for (const orgId of bulkData.organizations.associate) {
                await this.addOrganization(id, orgId);
            }
        }

        if (bulkData.organizations.create && Array.isArray(bulkData.organizations.create)) {
            for (const orgData of bulkData.organizations.create) {
                const { organizationContacts, deletedContactIds, ...organizationFields } = orgData;
                const newOrg = await this.organizationService.create(organizationFields);
                await this.addOrganization(id, newOrg.id);

                if (organizationContacts && Array.isArray(organizationContacts)) {
                    await this.handleOrganizationContacts(newOrg.id, organizationContacts, deletedContactIds);
                }
            }
        }

        if (bulkData.organizations.update && Array.isArray(bulkData.organizations.update)) {
            for (const { id: orgId, data: orgData } of bulkData.organizations.update) {
                const { organizationContacts, deletedContactIds, ...organizationFields } = orgData;
                await this.organizationService.update(orgId, organizationFields);

                if (organizationContacts && Array.isArray(organizationContacts)) {
                    await this.handleOrganizationContacts(orgId, organizationContacts, deletedContactIds);
                }
            }
        }

        if (bulkData.organizations.disassociate && Array.isArray(bulkData.organizations.disassociate)) {
            for (const orgId of bulkData.organizations.disassociate) {
                await this.removeOrganization(id, orgId);
            }
        }
    }


    private async handleProductOperations(id: string, bulkData: any): Promise<void> {
        if (!bulkData.products) return;

        if (bulkData.products.associate && Array.isArray(bulkData.products.associate)) {
            this.logger.log(`Associating products for client record ID: ${id}`);
            for (const productId of bulkData.products.associate) {
                await this.addProduct(id, productId);
            }
        }

        if (bulkData.products.create && Array.isArray(bulkData.products.create)) {
            this.logger.log(`Creating products for client record ID: ${id}`);
            for (const productData of bulkData.products.create) {
                const existingProduct = await this.productService.findByName(productData.productName);

                if (existingProduct) {
                    this.logger.log(`Product "${productData.productName}" already exists, associating instead of creating`);
                    await this.addProduct(id, existingProduct.id);
                } else {
                    const newProduct = await this.productService.create(productData);
                    await this.addProduct(id, newProduct.id);
                }
            }
        }

        if (bulkData.products.update && Array.isArray(bulkData.products.update)) {
            this.logger.log(`Updating products for client record ID: ${id}`);
            for (const { id: productId, data: productData } of bulkData.products.update) {
                await this.productService.update(productId, productData);
            }
        }

        if (bulkData.products.disassociate && Array.isArray(bulkData.products.disassociate)) {
            for (const productId of bulkData.products.disassociate) {
                await this.removeProduct(id, productId);
            }
        }
    }


    private async handleContactOperations(id: string, bulkData: any): Promise<void> {
        if (!bulkData.contacts) return;

        if (bulkData.contacts.create && Array.isArray(bulkData.contacts.create)) {
            for (const { contact, entityContact } of bulkData.contacts.create) {
                const newContact = await this.contactService.create(contact);
                await this.entityContactService.create({
                    ...entityContact,
                    entityId: id,
                    entityType: EntityType.CLIENT_RECORD,
                    contactId: newContact.id,
                });
            }
        }

        if (bulkData.contacts.associate && Array.isArray(bulkData.contacts.associate)) {
            for (const { contactId, entityContact } of bulkData.contacts.associate) {
                await this.entityContactService.create({
                    ...entityContact,
                    entityId: id,
                    entityType: EntityType.CLIENT_RECORD,
                    contactId,
                });
            }
        }

        if (bulkData.contacts.update && Array.isArray(bulkData.contacts.update)) {
            for (const { entityContactId, contact, ...updateData } of bulkData.contacts.update) {
                const updatedEntityContact = await this.entityContactService.update(entityContactId, updateData);

                if (contact && updatedEntityContact?.contactId) {
                    await this.contactService.update(updatedEntityContact.contactId, contact);
                }
            }
        }

        if (bulkData.contacts.delete && Array.isArray(bulkData.contacts.delete)) {
            for (const entityContactId of bulkData.contacts.delete) {
                await this.entityContactService.remove(entityContactId);
            }
        }
    }

    private async handleProcessConfigOperations(id: string, bulkData: any): Promise<void> {
        const processConfigHandlers = [
            { key: 'recallProcessConfigs', serviceClass: RecallProcessConfigService },
            { key: 'dispositionProcessConfigs', serviceClass: DispositionProcessConfigService },
            { key: 'complaintsProcessConfigs', serviceClass: ComplaintsProcessConfigService },
            { key: 'pvProcessConfigs', serviceClass: PvProcessConfigService },
            { key: 'tempExcursionPostReleaseConfigs', serviceClass: TempExcursionPostReleaseConfigService },
            { key: 'returnsProcessConfigs', serviceClass: ReturnsProcessConfigService },
            { key: 'destructionProcessConfigs', serviceClass: DestructionProcessConfigService },
            { key: 'hcLotReleaseConfigs', serviceClass: HcLotReleaseConfigService },
            { key: 'medicalDeviceReleaseConfigs', serviceClass: MedicalDeviceReleaseConfigService },
            { key: 'mandatoryProblemReportingConfigs', serviceClass: MandatoryProblemReportingConfigService },
            { key: 'shippingProcessConfigs', serviceClass: ShippingProcessConfigService },
        ];

        for (const { key, serviceClass } of processConfigHandlers) {
            if (bulkData[key]) {
                const service = this.moduleRef.get(serviceClass, { strict: false });
                if (service) {
                    if (bulkData[key].create && Array.isArray(bulkData[key].create)) {
                        for (const configData of bulkData[key].create) {
                            const data = { ...configData, clientInformationRecordId: id };

                            this.applySpecialFieldHandling(key, data);

                            delete data.id;
                            await service.create(data);
                        }
                    }

                    if (bulkData[key].update && Array.isArray(bulkData[key].update)) {
                        for (const updateItem of bulkData[key].update) {
                            const { id: configId, data: configData, deletedContactIds, deletedSopIds } = updateItem as any;
                            const data = { ...configData };

                            if (key === 'dispositionProcessConfigs') {
                                if (data.deletedContactIds === undefined && Array.isArray(deletedContactIds)) {
                                    data.deletedContactIds = deletedContactIds;
                                }

                                if (Array.isArray(data.deletedContactIds)) {
                                    data.deletedContactIds = data.deletedContactIds.filter(
                                        (x: any) => typeof x === 'string' && x.trim().length > 0,
                                    );
                                }
                            }

                            if (
                                key === 'complaintsProcessConfigs' ||
                                key === 'recallProcessConfigs' ||
                                key === 'pvProcessConfigs'
                            ) {
                                if (data.deletedSopIds === undefined && Array.isArray(deletedSopIds)) {
                                    data.deletedSopIds = deletedSopIds;
                                }

                                if (Array.isArray(data.deletedSopIds)) {
                                    data.deletedSopIds = data.deletedSopIds.filter(
                                        (x: any) => typeof x === 'string' && x.trim().length > 0,
                                    );
                                }
                            }

                            this.applySpecialFieldHandling(key, data);

                            await service.update(configId, data);
                        }
                    }

                    if (bulkData[key].delete && Array.isArray(bulkData[key].delete)) {
                        for (const configId of bulkData[key].delete) {
                            await service.remove(configId);
                        }
                    }
                }
            }
        }
    }


    private applySpecialFieldHandling(key: string, data: any): void {
        if (key === 'hcLotReleaseConfigs' && data.productId === '') {
            data.productId = null;
        }

        if (key === 'recallProcessConfigs') {
            if (data.emergencyContact1Id === '') data.emergencyContact1Id = null;
            if (data.emergencyContact2Id === '') data.emergencyContact2Id = null;
            if (data.reportingToHcContactId === '') data.reportingToHcContactId = null;
            if (data.followUpToHcContactId === '') data.followUpToHcContactId = null;
        }
        if (key === 'dispositionProcessConfigs') {
            if (data.productId === '') data.productId = null;
        }
        if (key === 'complaintsProcessConfigs') {
            if (data.intakeReportOrganizationId === '') data.intakeReportOrganizationId = null;
        }
        if (key === 'shippingProcessConfigs') {
            if (data.productId === '') data.productId = null;
            if (data.logisticsContactId === '') data.logisticsContactId = null;
        }
        if (key === 'pvProcessConfigs') {
            if (data.aeAssessmentOrganizationId === '') data.aeAssessmentOrganizationId = null;
            if (data.literatureSearchOrganizationId === '') data.literatureSearchOrganizationId = null;
            if (data.pmsOrganizationId === '') data.pmsOrganizationId = null;
        }
        if (key === 'tempExcursionPostReleaseConfigs') {
            if (data.intakeOrganizationId === '') data.intakeOrganizationId = null;
        }
    }


    private async handleWarehouseDetailsOperations(id: string, bulkData: any): Promise<void> {
        if (!bulkData.warehouseDetails) return;

        const warehouseDetailsService = this.moduleRef.get(WarehouseDetailsService, { strict: false });

        const syncWarehouseSops = async (warehouseDetailId: string, sops: any[]): Promise<void> => {
            if (!warehouseDetailId) return;

            const sopPayloads = Array.isArray(sops) ? sops : [];

            const hasAnyValidSop = sopPayloads.some((sop) => {
                if (!sop || typeof sop !== 'object') return false;
                const sopNumber = (sop.sopNumber || sop.sop_number || '').toString().trim();
                return !!sopNumber;
            });

            // Guard: if we got a non-empty array but none of the items look like SOP payloads,
            // do not attempt to diff/delete existing SOPs.
            if (sopPayloads.length > 0 && !hasAnyValidSop) {
                return;
            }

            const existing = await this.dataSource.manager.query(
                `SELECT id, sop_number FROM sops
                 WHERE warehouse_detail_id = $1 AND deleted_at IS NULL`,
                [warehouseDetailId],
            );

            const desiredIds = new Set<string>();
            const desiredNumbers = new Set<string>();

            for (const sop of sopPayloads) {
                if (!sop || typeof sop !== 'object') continue;
                const sopNumber = (sop.sopNumber || sop.sop_number || '').toString().trim();
                if (sopNumber) desiredNumbers.add(sopNumber);
                const sopId = sop.sopId || sop.id;
                if (typeof sopId === 'string' && sopId.length > 0 && !sopId.startsWith('temp-')) {
                    desiredIds.add(sopId);
                }
            }

            for (const sop of sopPayloads) {
                if (!sop || typeof sop !== 'object') continue;

                const sopNumber = (sop.sopNumber || sop.sop_number || '').toString().trim();
                if (!sopNumber) continue;

                const sopId = sop.sopId || sop.id;
                const isTempId = typeof sopId === 'string' && sopId.startsWith('temp-');
                const isNew = !!sop._isNew || isTempId || !sop.sopId;

                const sopRevision = sop.sopRevision ?? sop.sop_revision ?? null;
                const sopTitle = sop.sopTitle ?? sop.sop_title ?? null;
                const context = sop.context ?? null;
                const managedBy = sop.managedBy ?? sop.managed_by ?? null;
                const qncSop = sop.qncSop ?? sop.qnc_sop ?? false;

                if (!isNew && typeof sopId === 'string' && sopId.length > 0) {
                    await this.dataSource.manager.query(
                        `UPDATE sops
                         SET sop_number = $1,
                             sop_revision = $2,
                             sop_title = $3,
                             context = $4,
                             managed_by = $5,
                             qnc_sop = $6,
                             updated_at = NOW()
                         WHERE id = $7 AND warehouse_detail_id = $8 AND deleted_at IS NULL`,
                        [sopNumber, sopRevision || null, sopTitle || null, context || null, managedBy || null, qncSop || false, sopId, warehouseDetailId],
                    );
                    continue;
                }

                const existingByNumber = await this.dataSource.manager.query(
                    `SELECT id FROM sops
                     WHERE warehouse_detail_id = $1
                       AND sop_number = $2
                       AND COALESCE(sop_title, '') = COALESCE($3, '')
                       AND COALESCE(sop_revision, '') = COALESCE($4, '')
                       AND deleted_at IS NULL
                     LIMIT 1`,
                    [warehouseDetailId, sopNumber, sopTitle || null, sopRevision || null],
                );

                if (existingByNumber && existingByNumber.length > 0) {
                    await this.dataSource.manager.query(
                        `UPDATE sops
                         SET sop_revision = $1,
                             sop_title = $2,
                             context = $3,
                             managed_by = $4,
                             qnc_sop = $5,
                             updated_at = NOW()
                         WHERE id = $6`,
                        [sopRevision || null, sopTitle || null, context || null, managedBy || null, qncSop || false, existingByNumber[0].id],
                    );
                    desiredIds.add(existingByNumber[0].id);
                    continue;
                }

                await this.dataSource.manager.query(
                    `INSERT INTO sops (warehouse_detail_id, sop_number, sop_revision, sop_title, context, managed_by, qnc_sop)
                     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                    [warehouseDetailId, sopNumber, sopRevision || null, sopTitle || null, context || null, managedBy || null, qncSop || false],
                );
            }

            for (const row of existing) {
                const idToCheck = row?.id;
                const numberToCheck = (row?.sop_number || '').toString();
                const keep = (typeof idToCheck === 'string' && desiredIds.has(idToCheck)) || (numberToCheck && desiredNumbers.has(numberToCheck));
                if (!keep && idToCheck) {
                    await this.dataSource.manager.query(
                        `UPDATE sops SET deleted_at = NOW(), updated_at = NOW()
                         WHERE id = $1 AND deleted_at IS NULL`,
                        [idToCheck],
                    );
                }
            }
        };

        const upsertWarehouseProductManagement = async (
            warehouseDetailId: string,
            warehouseProductManagement: any,
        ): Promise<void> => {
            if (!warehouseDetailId) return;
            if (!warehouseProductManagement || typeof warehouseProductManagement !== 'object') return;

            const mapping: Record<string, string> = {
                statusControlPrimary: 'status_control_primary',
                wmsSystemName: 'wms_system_name',
                placardControlRef: 'placard_control_ref',
                productTrackingUnit: 'product_tracking_unit',
                newProductSetupProcess: 'new_product_setup_process',
                storageAmbient15_30C: 'storage_ambient15_30_c',
                storageAmbient15_25C: 'storage_ambient15_25_c',
                storageColdChain2_8C: 'storage_cold_chain2_8_c',
                storageAerosolCage: 'storage_aerosol_cage',
                storageControlledDrugCage: 'storage_controlled_drug_cage',
                storageOtherDesc: 'storage_other_desc',
                notes: 'notes',
                wmsScreenshotOnReceipt: 'wms_screenshot_on_receipt',
                wmsScreenshotOnDisposition: 'wms_screenshot_on_disposition',
            };

            const setClauses: string[] = [];
            const values: any[] = [];

            for (const [key, column] of Object.entries(mapping)) {
                if (warehouseProductManagement[key] === undefined) continue;

                let value = warehouseProductManagement[key];
                if (typeof value === 'string') {
                    value = value.trim().length > 0 ? value : null;
                }
                if (value === null) {
                    // explicit null should clear field
                }

                values.push(value);
                setClauses.push(`${column} = $${values.length}`);
            }

            if (setClauses.length === 0) {
                return;
            }

            const existing = await this.dataSource.manager.query(
                `SELECT id FROM warehouse_product_management
                 WHERE warehouse_detail_id = $1 AND deleted_at IS NULL
                 LIMIT 1`,
                [warehouseDetailId],
            );

            if (existing && existing.length > 0) {
                values.push(existing[0].id);
                await this.dataSource.manager.query(
                    `UPDATE warehouse_product_management
                     SET ${setClauses.join(', ')}, updated_at = NOW()
                     WHERE id = $${values.length}`,
                    values,
                );
                return;
            }

            const insertColumns = ['warehouse_detail_id', ...setClauses.map((c) => c.split('=')[0].trim())];
            const insertValues = [warehouseDetailId, ...values];
            const placeholders = insertValues.map((_, i) => `$${i + 1}`);

            await this.dataSource.manager.query(
                `INSERT INTO warehouse_product_management (${insertColumns.join(', ')})
                 VALUES (${placeholders.join(', ')})`,
                insertValues,
            );
        };

        if (bulkData.warehouseDetails.create && Array.isArray(bulkData.warehouseDetails.create)) {
            for (const warehouseData of bulkData.warehouseDetails.create) {
                const { contacts, warehouseProductManagement, sops, ...rest } = warehouseData as any;
                const data = { ...rest, clientInformationRecordId: id };

                if (data.organizationId === '') {
                    data.organizationId = null;
                }

                delete data.id;
                const created = await warehouseDetailsService.create(data);

                if (contacts !== undefined) {
                    await this.syncWarehouseContacts(created.id, contacts);
                }

                if (warehouseProductManagement !== undefined) {
                    await upsertWarehouseProductManagement(created.id, warehouseProductManagement);
                }

                if (sops !== undefined) {
                    await syncWarehouseSops(created.id, sops);
                }
            }
        }

        if (bulkData.warehouseDetails.update && Array.isArray(bulkData.warehouseDetails.update)) {
            for (const { id: warehouseId, data: warehouseData } of bulkData.warehouseDetails.update) {
                const { contacts, warehouseProductManagement, sops, ...rest } = warehouseData as any;
                const data = { ...rest };

                if (data.organizationId === '') {
                    data.organizationId = null;
                }

                await warehouseDetailsService.update(warehouseId, data);

                if (contacts !== undefined) {
                    await this.syncWarehouseContacts(warehouseId, contacts);
                }

                if (warehouseProductManagement !== undefined) {
                    await upsertWarehouseProductManagement(warehouseId, warehouseProductManagement);
                }

                if (sops !== undefined) {
                    await syncWarehouseSops(warehouseId, sops);
                }
            }
        }

        if (bulkData.warehouseDetails.delete && Array.isArray(bulkData.warehouseDetails.delete)) {
            for (const warehouseId of bulkData.warehouseDetails.delete) {
                await warehouseDetailsService.remove(warehouseId);
            }
        }
    }


    private async syncWarehouseContacts(warehouseId: string, contacts: any[]): Promise<void> {
        const existing = await this.entityContactService.findByEntityIdAndType(warehouseId, EntityType.WAREHOUSE);

        const desired: Array<{ contactId: string; roleDescription?: string; context?: string }> = [];
        const contactPayloads = Array.isArray(contacts) ? contacts : [];

        for (const c of contactPayloads) {
            if (!c || typeof c !== 'object') continue;

            const isTempId = typeof (c as any).id === 'string' && (c as any).id.startsWith('temp-');
            const isNew = (c as any)._isNew || isTempId;
            const isUpdated = !!(c as any)._isUpdated;

            if (isNew) {
                const newContact = await this.contactService.create({
                    fullName: c.fullName,
                    positionTitle: c.positionTitle || null,
                    email: c.email || null,
                    phone: c.phone || null,
                });

                desired.push({
                    contactId: newContact.id,
                    roleDescription: c.roleDescription || undefined,
                    context: c.context || undefined,
                });
                continue;
            }

            const contactId = c.contactId || c.id;
            if (!contactId) continue;

            if (isUpdated) {
                await this.contactService.update(contactId, {
                    fullName: c.fullName,
                    positionTitle: c.positionTitle || null,
                    email: c.email || null,
                    phone: c.phone || null,
                });
            }

            desired.push({
                contactId,
                roleDescription: c.roleDescription || undefined,
                context: c.context || undefined,
            });
        }

        const key = (x: any) => `${x.contactId}__${x.roleDescription || ''}__${x.context || ''}`;
        const desiredKeys = new Set(desired.map(key));

        for (const rel of existing) {
            if (!desiredKeys.has(key(rel))) {
                await this.entityContactService.remove(rel.id);
            }
        }

        const existingKeys = new Set(existing.map(key));
        for (const c of desired) {
            if (!existingKeys.has(key(c))) {
                await this.entityContactService.create({
                    entityId: warehouseId,
                    entityType: EntityType.WAREHOUSE,
                    contactId: c.contactId,
                    roleDescription: c.roleDescription,
                    context: c.context,
                });
            }
        }
    }


    private async handleDocumentApprovalOperations(id: string, bulkData: any, queryRunner: any): Promise<void> {
        if (!bulkData.documentApprovals) return;

        if (bulkData.documentApprovals.create && Array.isArray(bulkData.documentApprovals.create)) {
            for (const approvalData of bulkData.documentApprovals.create) {
                const createData = {
                    clientInformationRecordId: id,
                    signerName: approvalData.signerName,
                    signedBy: approvalData.signedBy || undefined,
                    signingReason: approvalData.signingReason || undefined,
                    signatureHash: approvalData.signatureHash || undefined,
                };
                if (approvalData.signingTime) {
                    createData['signingTime'] = new Date(approvalData.signingTime);
                }
                const newApproval = queryRunner.manager.create(
                    ClientInformationRecordDocumentApprovalEntity,
                    createData
                );
                await queryRunner.manager.save(newApproval);
            }
        }

        if (bulkData.documentApprovals.update && Array.isArray(bulkData.documentApprovals.update)) {
            for (const { id: approvalId, data: approvalData } of bulkData.documentApprovals.update) {
                const updateData = {
                    signerName: approvalData.signerName,
                    signedBy: approvalData.signedBy || null,
                    signingReason: approvalData.signingReason || null,
                    signatureHash: approvalData.signatureHash || null,
                };
                if (approvalData.signingTime) {
                    updateData['signingTime'] = new Date(approvalData.signingTime);
                }
                await queryRunner.manager.update(
                    ClientInformationRecordDocumentApprovalEntity,
                    { id: approvalId },
                    updateData
                );
            }
        }

        if (bulkData.documentApprovals.delete && Array.isArray(bulkData.documentApprovals.delete)) {
            for (const approvalId of bulkData.documentApprovals.delete) {
                await queryRunner.manager.delete(
                    ClientInformationRecordDocumentApprovalEntity,
                    { id: approvalId }
                );
            }
        }
    }


    private async handleRegulatoryDetailsOperations(id: string, bulkData: any, queryRunner: any): Promise<void> {
        if (!bulkData.regulatoryDetails) return;

        const details = bulkData.regulatoryDetails || {};

        const existing = await queryRunner.manager.query(
            `SELECT id FROM regulatory_details
             WHERE client_information_record_id = $1 AND deleted_at IS NULL
             LIMIT 1`,
            [id],
        );

        const qcManagesProductLifeCycle = details.qcManagesProductLifeCycle ?? false;
        const qcReviewsMasterDocuments = details.qcReviewsMasterDocuments ?? false;
        const qcManagesDel = details.qcManagesDel ?? false;
        const comments = details.comments ?? null;
        const notes = details.notes ?? null;

        if (existing && existing.length > 0) {
            await queryRunner.manager.query(
                `UPDATE regulatory_details
                 SET qc_manages_product_life_cycle = $1,
                     qc_reviews_master_documents = $2,
                     qc_manages_del = $3,
                     comments = $4,
                     notes = $5,
                     updated_at = NOW()
                 WHERE id = $6`,
                [
                    qcManagesProductLifeCycle,
                    qcReviewsMasterDocuments,
                    qcManagesDel,
                    comments,
                    notes,
                    existing[0].id,
                ],
            );
        } else {
            await queryRunner.manager.query(
                `INSERT INTO regulatory_details
                 (client_information_record_id, qc_manages_product_life_cycle, qc_reviews_master_documents, qc_manages_del, comments, notes)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [
                    id,
                    qcManagesProductLifeCycle,
                    qcReviewsMasterDocuments,
                    qcManagesDel,
                    comments,
                    notes,
                ],
            );
        }
    }

    async bulkUpdate(id: string, bulkData: any, userId?: string): Promise<ClientInformationRecordEntity> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const clientRecord = await this.findOne(id);

            let oldDataForTracking: any = null;
            let newVersionMajor: number | null = null;
            let newVersionMinor: number | null = null;
            const versionUpgrade = bulkData.versionUpgrade;
            const versionComment = bulkData?.versionUpgrade?.comment;

            if (versionUpgrade && versionUpgrade.upgradeMajor !== undefined && userId) {
                oldDataForTracking = await this.fetchCompleteRecordData(id, queryRunner.manager);

                const nextVersion = this.cirVersioningService.calculateNextVersion(
                    {
                        versionMajor: clientRecord.versionMajor,
                        versionMinor: clientRecord.versionMinor,
                        versionString: clientRecord.versionString,
                    },
                    versionUpgrade.upgradeMajor,
                );
                newVersionMajor = nextVersion.versionMajor;
                newVersionMinor = nextVersion.versionMinor;
            }

            await this.handleBasicInformationUpdate(id, clientRecord, bulkData, queryRunner);

            await this.handleOrganizationOperations(id, bulkData);

            await this.handleProductOperations(id, bulkData);

            await this.handleContactOperations(id, bulkData);

            await this.handleProcessConfigOperations(id, bulkData);

            await this.handleWarehouseDetailsOperations(id, bulkData);

            await this.handleRegulatoryDetailsOperations(id, bulkData, queryRunner);

            await this.handleDocumentApprovalOperations(id, bulkData, queryRunner);


            if (versionUpgrade && versionUpgrade.upgradeMajor !== undefined && userId && oldDataForTracking && newVersionMajor !== null && newVersionMinor !== null) {

                await this.trackVersionChanges(
                    id,
                    newVersionMajor,
                    newVersionMinor,
                    userId,
                    queryRunner.manager,
                    oldDataForTracking,
                    undefined,
                    versionComment,
                );

                await queryRunner.manager.update(
                    ClientInformationRecordEntity,
                    { id },
                    {
                        versionMajor: newVersionMajor,
                        versionMinor: newVersionMinor,
                    }
                );
            }
            await queryRunner.commitTransaction();

            const updatedClientRecord = await this.findOne(id);
            return updatedClientRecord;
        } catch (error) {
            await queryRunner.rollbackTransaction();
            this.logger.error(`Bulk update failed for CIR ${id}:`, error);
            throw error;
        } finally {
            await queryRunner.release();
        }
    }


    private async handleOrganizationContacts(
        organizationId: string,
        contacts: any[],
        deletedContactIds?: string[]
    ): Promise<void> {
        for (const contact of contacts) {
            const { _isNew, _isUpdated, ...contactData } = contact;


            if (_isNew) {
                await this.organizationService.addContact(
                    organizationId,
                    contactData.id,
                    contactData.roleDescription,
                    contactData.context
                );
            } else if (_isUpdated) {
                await this.organizationService.updateContactRole(
                    organizationId,
                    contactData.id,
                    contactData.roleDescription,
                    contactData.context
                );
            }

        }


        if (deletedContactIds && deletedContactIds.length > 0) {
            for (const contactId of deletedContactIds) {
                await this.organizationService.removeContact(organizationId, contactId);
            }
        }
    }


    private async saveClientQualityManualContacts(clientRecordId: string, contactIds: string[]): Promise<void> {
        const promises = contactIds.map((contactId) =>
            this.entityContactService.create({
                entityId: clientRecordId,
                entityType: EntityType.CLIENT_QUALITY_MANUAL,
                contactId: contactId,
                context: 'Client Quality Manual Contact',
            }),
        );
        await Promise.all(promises);
    }

    private async updateClientQualityManualContacts(clientRecordId: string, contactIds: string[]): Promise<void> {
        // Find existing contacts for this entity type
        const manualContacts = await this.entityContactService.findByEntityIdAndType(clientRecordId, EntityType.CLIENT_QUALITY_MANUAL);

        // Remove them
        if (manualContacts.length > 0) {
            await Promise.all(manualContacts.map((c) => this.entityContactService.remove(c.id)));
        }

        // Save new ones
        if (contactIds.length > 0) {
            await this.saveClientQualityManualContacts(clientRecordId, contactIds);
        }
    }

    /**
     * Helper method to create a notification
     */
    private async createNotification(userId: string, notificationData: {
        type: NotificationType;
        title: string;
        message: string;
        actionUrl?: string;
        metadata?: any;
    }): Promise<void> {
        try {
            await this.notificationService.create({
                userId,
                type: notificationData.type,
                category: NotificationCategory.DOCUMENT_WORKFLOW,
                priority: NotificationPriority.NORMAL,
                title: notificationData.title,
                message: notificationData.message,
                actionUrl: notificationData.actionUrl,
                metadata: notificationData.metadata,
            });
        } catch (error) {
            this.logger.error(`Failed to create notification for user ${userId}: ${error.message}`, error.stack);
            // Don't throw - notification failure shouldn't break the main flow
        }
    }
}


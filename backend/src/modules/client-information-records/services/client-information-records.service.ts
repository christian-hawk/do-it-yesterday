import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import {
    ClientInformationRecordRepository,
    ClientInformationRecordGeneralOverviewRepository,
    ClientInformationRecordLicensableActivityRepository,
    ClientInformationRecordProductStorageRepository,
} from '../repositories';
import { ClientInformationRecordEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { ProductService } from '@qc/modules/products/services';
import { OrganizationService } from '@qc/modules/organizations/services';
import { EntityContactService } from '@qc/modules/contacts';
import { EntityType, GeneralOverviewType, ActivityType, StorageType, UserRole } from '@qc/shared/enums';

interface CreateClientInformationRecordData
    extends Omit<
        Partial<ClientInformationRecordEntity>,
        'generalOverview' | 'licensableActivities' | 'productStorageConfigs'
    > {
    generalOverview?: GeneralOverviewType[];
    licensableActivities?: ActivityType[];
    productStorageConfigs?: StorageType[];
}

interface UpdateClientInformationRecordData
    extends Omit<
        Partial<ClientInformationRecordEntity>,
        'generalOverview' | 'licensableActivities' | 'productStorageConfigs'
    > {
    generalOverview?: GeneralOverviewType[];
    licensableActivities?: ActivityType[];
    productStorageConfigs?: StorageType[];
}

@Injectable()
export class ClientInformationRecordService {
    constructor(
        private readonly clientInformationRecordRepository: ClientInformationRecordRepository,
        private readonly generalOverviewRepository: ClientInformationRecordGeneralOverviewRepository,
        private readonly licensableActivityRepository: ClientInformationRecordLicensableActivityRepository,
        private readonly productStorageRepository: ClientInformationRecordProductStorageRepository,
        private readonly productService: ProductService,
        private readonly organizationService: OrganizationService,
        private readonly entityContactService: EntityContactService,
    ) {}

    /**
     * Creates a new client information record.
     *
     * @param data - Partial client information record entity data to create the record
     * @returns Promise containing the newly created client information record entity
     */
    async create(data: CreateClientInformationRecordData): Promise<ClientInformationRecordEntity> {
        const { generalOverview, licensableActivities, productStorageConfigs, ...clientRecordData } = data;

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
        const relations = ['licensableActivities', 'generalOverview', 'documentApprovals', 'productStorageConfigs'];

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
    async update(id: string, data: UpdateClientInformationRecordData): Promise<ClientInformationRecordEntity> {
        const { generalOverview, licensableActivities, productStorageConfigs, ...clientRecordData } = data;

        const clientRecord = await this.findOne(id);

        // Check if document number is being changed and if it already exists
        if (clientRecordData.documentNumber && clientRecordData.documentNumber !== clientRecord.documentNumber) {
            const exists = await this.isDuplicateDocumentNumber(clientRecordData.documentNumber, id);
            if (exists) {
                throw new ConflictException(`Document number "${clientRecordData.documentNumber}" already exists`);
            }
        }

        Object.assign(clientRecord, clientRecordData);
        const updatedClientRecord = await this.clientInformationRecordRepository.save(clientRecord);

        if (generalOverview !== undefined) {
            await this.updateGeneralOverview(id, generalOverview);
        }

        if (licensableActivities !== undefined) {
            await this.updateLicensableActivities(id, licensableActivities);
        }

        if (productStorageConfigs !== undefined) {
            await this.updateProductStorageConfigs(id, productStorageConfigs);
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

        if (!clientRecord.products.some((p) => p.id === productId)) {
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

    async getOrganizations(clientRecordId: string): Promise<any[]> {
        const clientRecord = await this.clientInformationRecordRepository.findOneExtended({
            where: { id: clientRecordId },
            relations: ['organizations'],
        });

        if (!clientRecord) {
            throw new NotFoundException(`Client information record with ID "${clientRecordId}" not found`);
        }

        return clientRecord.organizations || [];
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

            return count > 0;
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
        // First, get the client IDs that the user has access to
        const accessQuery = this.clientInformationRecordRepository.manager
            .createQueryBuilder()
            .select('uca.client_information_record_id')
            .from('user_client_access', 'uca')
            .where('uca.user_id = :userId', { userId });

        const clientIds = await accessQuery.getRawMany();
        const clientIdList = clientIds.map((item: any) => item.uca_client_information_record_id as string);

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
                    'uca.created_at as "grantedAt"'
                ])
                .from('user_client_access', 'uca')
                .leftJoin('users', 'u', 'u.id = uca.user_id')
                .leftJoin('client_information_records', 'cir', 'cir.id = uca.client_information_record_id')
                .where('u.deleted_at IS NULL')
                .andWhere('cir.deleted_at IS NULL')
                .andWhere('u.role NOT IN (:...adminRoles)', { adminRoles: ['System Administrator', 'Quality Control Officer'] })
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
                grantedAt: row.grantedAt
            }));
        } catch (error) {
            console.error('Error in getAccessControlList:', error);
            throw error;
        }
    }
}

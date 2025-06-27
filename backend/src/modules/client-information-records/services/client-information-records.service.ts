import { Injectable, NotFoundException } from '@nestjs/common';
import { ClientInformationRecordRepository } from '../repositories';
import { ClientInformationRecordEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { ProductService } from '@qc/modules/products/services';
import { OrganizationService } from '@qc/modules/organizations/services';
import { EntityContactService } from '@qc/modules/contacts';
import { EntityType } from '@qc/shared/enums';

@Injectable()
export class ClientInformationRecordService {
    constructor(
        private readonly clientInformationRecordRepository: ClientInformationRecordRepository,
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
    async create(data: Partial<ClientInformationRecordEntity>): Promise<ClientInformationRecordEntity> {
        const clientRecord = this.clientInformationRecordRepository.create(data);
        return await this.clientInformationRecordRepository.save(clientRecord);
    }

    /**
     * Retrieves a paginated list of all client information records.
     * Includes related licensable activities and document approvals in the results.
     *
     * @param page - Page number for pagination (defaults to 1)
     * @param limit - Number of records per page (defaults to 10)
     * @returns Promise containing paginated client information record results with metadata
     */
    async findAll(page = 1, limit = 10): Promise<PaginatedResult<ClientInformationRecordEntity>> {
        const offset = (page - 1) * limit;
        const [items, totalCount] = await this.clientInformationRecordRepository.findAndCountExtended({
            orderBy: { field: 'createdAt', direction: 'DESC' },
            limit,
            offset,
            relations: ['licensableActivities', 'documentApprovals'],
        });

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
        const relations = ['licensableActivities', 'documentApprovals'];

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
    async update(id: string, data: Partial<ClientInformationRecordEntity>): Promise<ClientInformationRecordEntity> {
        const clientRecord = await this.findOne(id);
        Object.assign(clientRecord, data);
        return await this.clientInformationRecordRepository.save(clientRecord);
    }

    /**
     * Removes a client information record from the database.
     *
     * @param id - The unique identifier of the client information record to remove
     * @returns Promise that resolves when the client information record is removed
     * @throws {NotFoundException} When client information record with the specified ID is not found
     */
    async remove(id: string): Promise<void> {
        const clientRecord = await this.findOne(id);
        await this.clientInformationRecordRepository.remove(clientRecord);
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
}

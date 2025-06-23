import { Injectable, NotFoundException } from '@nestjs/common';
import { ClientInformationRecordRepository } from '../repositories';
import { ClientInformationRecordEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { ProductService } from '@qc/modules/products/services';
import { OrganizationService } from '@qc/modules/organizations/services';

@Injectable()
export class ClientInformationRecordService {
    constructor(
        private readonly clientInformationRecordRepository: ClientInformationRecordRepository,
        private readonly productService: ProductService,
        private readonly organizationService: OrganizationService,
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
    async findOne(id: string, include?: string): Promise<any> {
        const clientRecord = await this.clientInformationRecordRepository.findOneExtended({
            where: { id },
            relations: ['licensableActivities', 'documentApprovals'],
        });

        if (!clientRecord) {
            throw new NotFoundException(`Client information record with ID "${id}" not found`);
        }

        if (!include) {
            return clientRecord;
        }

        const includeFields = include.split(',').map((field) => field.trim());
        const result: any = { ...clientRecord };

        if (includeFields.includes('products')) {
            const products = await this.productService.findAll({ page: 1, limit: 100 });
            result.products = products.items.filter((p) => p.clientInformationRecordId === id);
        }

        if (includeFields.includes('organizations')) {
            const organizations = await this.organizationService.findAll({ page: 1, limit: 100 });
            result.organizations = organizations.items.filter((o) => o.clientInformationRecordId === id);
        }

        return result;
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
        const clientRecord = (await this.findOne(id)) as ClientInformationRecordEntity;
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
        const clientRecord = (await this.findOne(id)) as ClientInformationRecordEntity;
        await this.clientInformationRecordRepository.remove(clientRecord);
    }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { WarehouseDetailsRepository } from '../repositories/warehouse-details.repository';
import { WarehouseDetailsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class WarehouseDetailsService {
    constructor(private readonly warehouseDetailsRepository: WarehouseDetailsRepository) {}

    /**
     * Creates a new warehouse details configuration.
     *
     * @param data - Partial warehouse details entity data to create the configuration
     * @returns Promise containing the newly created warehouse details entity
     */
    async create(data: Partial<WarehouseDetailsEntity>): Promise<WarehouseDetailsEntity> {
        const warehouseDetails = this.warehouseDetailsRepository.create(data);
        return await this.warehouseDetailsRepository.save(warehouseDetails);
    }

    /**
     * Retrieves all warehouse details configurations for a specific client information record.
     *
     * @param clientInformationRecordId - The ID of the client information record
     * @param page - Page number for pagination (defaults to 1)
     * @param limit - Number of records per page (defaults to 10)
     * @returns Promise containing paginated warehouse details results with metadata
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page = 1,
        limit = 10,
    ): Promise<PaginatedResult<WarehouseDetailsEntity>> {
        const offset = (page - 1) * limit;
        const [items, totalCount] = await this.warehouseDetailsRepository.findAndCountExtended({
            where: { clientInformationRecordId },
            orderBy: { field: 'createdAt', direction: 'DESC' },
            limit,
            offset,
            relations: ['productManagement'],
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
     * Retrieves a single warehouse details configuration by its ID.
     *
     * @param id - The unique identifier of the warehouse details configuration to retrieve
     * @returns Promise containing the warehouse details entity with relations
     * @throws {NotFoundException} When warehouse details configuration with the specified ID is not found
     */
    async findOne(id: string): Promise<WarehouseDetailsEntity> {
        const warehouseDetails = await this.warehouseDetailsRepository.findOneExtended({
            where: { id },
            relations: ['productManagement', 'clientInformationRecord'],
        });

        if (!warehouseDetails) {
            throw new NotFoundException(`Warehouse details configuration with ID "${id}" not found`);
        }

        return warehouseDetails;
    }

    /**
     * Updates an existing warehouse details configuration with new data.
     *
     * @param id - The unique identifier of the warehouse details configuration to update
     * @param data - Partial warehouse details entity data to update
     * @returns Promise containing the updated warehouse details entity
     * @throws {NotFoundException} When warehouse details configuration with the specified ID is not found
     */
    async update(id: string, data: Partial<WarehouseDetailsEntity>): Promise<WarehouseDetailsEntity> {
        const warehouseDetails = await this.findOne(id);
        Object.assign(warehouseDetails, data);
        return await this.warehouseDetailsRepository.save(warehouseDetails);
    }

    /**
     * Removes a warehouse details configuration from the database.
     *
     * @param id - The unique identifier of the warehouse details configuration to remove
     * @returns Promise that resolves when the warehouse details configuration is removed
     * @throws {NotFoundException} When warehouse details configuration with the specified ID is not found
     */
    async remove(id: string): Promise<void> {
        const warehouseDetails = await this.findOne(id);
        await this.warehouseDetailsRepository.remove(warehouseDetails);
    }
}

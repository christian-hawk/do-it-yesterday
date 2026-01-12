import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { WarehouseDetailsRepository } from '../repositories';
import { WarehouseDetailsEntity } from '../entities/warehouse-details.entity';
import { ShippingProcessConfigEntity } from '@qc/modules/client-information-records/entities/shipping-process-config.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class WarehouseDetailsService {
    constructor(
        private readonly warehouseDetailsRepository: WarehouseDetailsRepository,
        @InjectRepository(ShippingProcessConfigEntity)
        private readonly shippingProcessConfigRepository: Repository<ShippingProcessConfigEntity>,
    ) {}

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
            where: { clientInformationRecordId: clientInformationRecordId },
            orderBy: { field: 'createdAt', direction: 'DESC' },
            limit,
            offset,
            relations: ['productManagement', 'sops'],
        });

        // Manually attach shipping process configs
        const enrichedItems = await this.attachShippingProcessConfigs(items);

        return {
            items: enrichedItems,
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
            relations: ['productManagement', 'sops'],
        });

        if (!warehouseDetails) {
            throw new NotFoundException(`Warehouse details configuration with ID "${id}" not found`);
        }

        // Manually attach shipping process configs
        const enriched = await this.attachShippingProcessConfigs([warehouseDetails]);
        return enriched[0];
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

    /**
     * Manually attaches shipping process configurations to warehouse details
     * Since there's no foreign key constraint, we need to manually query and attach
     *
     * @param warehouses - Array of warehouse details entities
     * @returns Promise containing warehouses with attached shipping process configs
     */
    private async attachShippingProcessConfigs(
        warehouses: WarehouseDetailsEntity[],
    ): Promise<WarehouseDetailsEntity[]> {
        if (!warehouses || warehouses.length === 0) {
            return warehouses;
        }

        const warehouseIds = warehouses.map((w) => w.id);

        // Query all shipping process configs for these warehouses
        const shippingConfigs = await this.shippingProcessConfigRepository.find({
            where: {
                warehouseDetailId: In(warehouseIds),
            },
        });

        // Attach shipping configs to their respective warehouses
        return warehouses.map((warehouse) => {
            warehouse.shippingProcessConfigs = shippingConfigs.filter(
                (config) => config.warehouseDetailId === warehouse.id,
            );
            return warehouse;
        });
    }
}

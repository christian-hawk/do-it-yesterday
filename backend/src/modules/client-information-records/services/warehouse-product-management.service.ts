import { Injectable, NotFoundException } from '@nestjs/common';
import { WarehouseProductManagementRepository } from '../repositories/warehouse-product-management.repository';
import { WarehouseProductManagementEntity } from '../entities/warehouse-product-management.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class WarehouseProductManagementService {
    constructor(private readonly warehouseProductManagementRepository: WarehouseProductManagementRepository) {}

    /**
     * Creates a new warehouse product management configuration
     * @param createData - The data to create the warehouse product management configuration
     * @returns Promise<WarehouseProductManagementEntity> - The created warehouse product management configuration
     * @throws BadRequestException - When validation fails
     */
    async create(createData: Partial<WarehouseProductManagementEntity>): Promise<WarehouseProductManagementEntity> {
        const warehouseProductManagement = this.warehouseProductManagementRepository.create(createData);
        return await this.warehouseProductManagementRepository.save(warehouseProductManagement);
    }

    /**
     * Retrieves all warehouse product management configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<WarehouseProductManagementEntity>> - Paginated list of warehouse product management configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<WarehouseProductManagementEntity>> {
        const { data, total } =
            await this.warehouseProductManagementRepository.findByClientInformationRecordIdWithPagination(
                clientInformationRecordId,
                page,
                limit,
            );

        return {
            items: data,
            meta: {
                totalCount: total,
                totalPages: Math.ceil(total / limit),
                currentPage: page,
                limit,
            },
        };
    }

    /**
     * Retrieves a single warehouse product management configuration by ID
     * @param id - The warehouse product management configuration ID
     * @returns Promise<WarehouseProductManagementEntity> - The warehouse product management configuration
     * @throws NotFoundException - When warehouse product management configuration is not found
     */
    async findOne(id: string): Promise<WarehouseProductManagementEntity> {
        const warehouseProductManagement = await this.warehouseProductManagementRepository.findOne({
            where: { id },
            relations: ['warehouse'],
        });

        if (!warehouseProductManagement) {
            throw new NotFoundException(`Warehouse product management configuration with ID ${id} not found`);
        }

        return warehouseProductManagement;
    }

    /**
     * Updates an existing warehouse product management configuration
     * @param id - The warehouse product management configuration ID
     * @param updateData - The data to update the warehouse product management configuration
     * @returns Promise<WarehouseProductManagementEntity> - The updated warehouse product management configuration
     * @throws NotFoundException - When warehouse product management configuration is not found
     */
    async update(
        id: string,
        updateData: Partial<WarehouseProductManagementEntity>,
    ): Promise<WarehouseProductManagementEntity> {
        const warehouseProductManagement = await this.findOne(id);
        Object.assign(warehouseProductManagement, updateData);
        return await this.warehouseProductManagementRepository.save(warehouseProductManagement);
    }

    /**
     * Removes a warehouse product management configuration (soft delete)
     * @param id - The warehouse product management configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When warehouse product management configuration is not found
     */
    async remove(id: string): Promise<void> {
        const warehouseProductManagement = await this.findOne(id);
        await this.warehouseProductManagementRepository.delete(id);
    }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { ShippingProcessConfigRepository } from '../repositories/shipping-process-config.repository';
import { ShippingProcessConfigEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class ShippingProcessConfigService {
    constructor(private readonly shippingProcessConfigRepository: ShippingProcessConfigRepository) {}

    /**
     * Creates a new shipping process configuration
     * @param createData - The data to create the shipping process configuration
     * @returns Promise<ShippingProcessConfigEntity> - The created shipping process configuration
     * @throws BadRequestException - When validation fails
     */
    async create(createData: Partial<ShippingProcessConfigEntity>): Promise<ShippingProcessConfigEntity> {
        const shippingConfig = this.shippingProcessConfigRepository.create(createData);
        return await this.shippingProcessConfigRepository.save(shippingConfig);
    }

    /**
     * Retrieves all shipping process configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<ShippingProcessConfigEntity>> - Paginated list of shipping process configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<ShippingProcessConfigEntity>> {
        const { data, total } =
            await this.shippingProcessConfigRepository.findByClientInformationRecordIdWithPagination(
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
     * Retrieves a single shipping process configuration by ID
     * @param id - The shipping process configuration ID
     * @returns Promise<ShippingProcessConfigEntity> - The shipping process configuration
     * @throws NotFoundException - When shipping process configuration is not found
     */
    async findOne(id: string): Promise<ShippingProcessConfigEntity> {
        const shippingConfig = await this.shippingProcessConfigRepository.findOne({
            where: { id },
        });

        if (!shippingConfig) {
            throw new NotFoundException(`Shipping process configuration with ID ${id} not found`);
        }

        return shippingConfig;
    }

    /**
     * Updates an existing shipping process configuration
     * @param id - The shipping process configuration ID
     * @param updateData - The data to update the shipping process configuration
     * @returns Promise<ShippingProcessConfigEntity> - The updated shipping process configuration
     * @throws NotFoundException - When shipping process configuration is not found
     */
    async update(id: string, updateData: Partial<ShippingProcessConfigEntity>): Promise<ShippingProcessConfigEntity> {
        const shippingConfig = await this.findOne(id);
        Object.assign(shippingConfig, updateData);
        return await this.shippingProcessConfigRepository.save(shippingConfig);
    }

    /**
     * Removes a shipping process configuration (soft delete)
     * @param id - The shipping process configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When shipping process configuration is not found
     */
    async remove(id: string): Promise<void> {
        const shippingConfig = await this.findOne(id);
        await this.shippingProcessConfigRepository.delete(id);
    }
}

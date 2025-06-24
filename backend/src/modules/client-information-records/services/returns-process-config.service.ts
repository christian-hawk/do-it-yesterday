import { Injectable, NotFoundException } from '@nestjs/common';
import { ReturnsProcessConfigRepository } from '../repositories/returns-process-config.repository';
import { ReturnsProcessConfigEntity } from '../entities/returns-process-config.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class ReturnsProcessConfigService {
    constructor(private readonly returnsProcessConfigRepository: ReturnsProcessConfigRepository) {}

    /**
     * Creates a new returns process configuration
     * @param createData - The data to create the returns process configuration
     * @returns Promise<ReturnsProcessConfigEntity> - The created returns process configuration
     * @throws BadRequestException - When validation fails
     */
    async create(createData: Partial<ReturnsProcessConfigEntity>): Promise<ReturnsProcessConfigEntity> {
        const returnsConfig = this.returnsProcessConfigRepository.create(createData);
        return await this.returnsProcessConfigRepository.save(returnsConfig);
    }

    /**
     * Retrieves all returns process configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<ReturnsProcessConfigEntity>> - Paginated list of returns process configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<ReturnsProcessConfigEntity>> {
        const { data, total } = await this.returnsProcessConfigRepository.findByClientInformationRecordIdWithPagination(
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
     * Retrieves a single returns process configuration by ID
     * @param id - The returns process configuration ID
     * @returns Promise<ReturnsProcessConfigEntity> - The returns process configuration
     * @throws NotFoundException - When returns process configuration is not found
     */
    async findOne(id: string): Promise<ReturnsProcessConfigEntity> {
        const returnsConfig = await this.returnsProcessConfigRepository.findOne({
            where: { id },
        });

        if (!returnsConfig) {
            throw new NotFoundException(`Returns process configuration with ID ${id} not found`);
        }

        return returnsConfig;
    }

    /**
     * Updates an existing returns process configuration
     * @param id - The returns process configuration ID
     * @param updateData - The data to update the returns process configuration
     * @returns Promise<ReturnsProcessConfigEntity> - The updated returns process configuration
     * @throws NotFoundException - When returns process configuration is not found
     */
    async update(id: string, updateData: Partial<ReturnsProcessConfigEntity>): Promise<ReturnsProcessConfigEntity> {
        const returnsConfig = await this.findOne(id);
        Object.assign(returnsConfig, updateData);
        return await this.returnsProcessConfigRepository.save(returnsConfig);
    }

    /**
     * Removes a returns process configuration (soft delete)
     * @param id - The returns process configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When returns process configuration is not found
     */
    async remove(id: string): Promise<void> {
        const returnsConfig = await this.findOne(id);
        await this.returnsProcessConfigRepository.delete(id);
    }
}

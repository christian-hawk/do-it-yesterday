import { Injectable, NotFoundException } from '@nestjs/common';
import { DestructionProcessConfigRepository } from '../repositories/destruction-process-config.repository';
import { DestructionProcessConfigEntity } from '../entities/destruction-process-config.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class DestructionProcessConfigService {
    constructor(private readonly destructionProcessConfigRepository: DestructionProcessConfigRepository) {}

    /**
     * Creates a new destruction process configuration
     * @param createData - The data to create the destruction process configuration
     * @returns Promise<DestructionProcessConfigEntity> - The created destruction process configuration
     * @throws BadRequestException - When validation fails
     */
    async create(createData: Partial<DestructionProcessConfigEntity>): Promise<DestructionProcessConfigEntity> {
        const destructionConfig = this.destructionProcessConfigRepository.create(createData);
        return await this.destructionProcessConfigRepository.save(destructionConfig);
    }

    /**
     * Retrieves all destruction process configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<DestructionProcessConfigEntity>> - Paginated list of destruction process configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<DestructionProcessConfigEntity>> {
        const { data, total } =
            await this.destructionProcessConfigRepository.findByClientInformationRecordIdWithPagination(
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
     * Retrieves a single destruction process configuration by ID
     * @param id - The destruction process configuration ID
     * @returns Promise<DestructionProcessConfigEntity> - The destruction process configuration
     * @throws NotFoundException - When destruction process configuration is not found
     */
    async findOne(id: string): Promise<DestructionProcessConfigEntity> {
        const destructionConfig = await this.destructionProcessConfigRepository.findOne({
            where: { id },
        });

        if (!destructionConfig) {
            throw new NotFoundException(`Destruction process configuration with ID ${id} not found`);
        }

        return destructionConfig;
    }

    /**
     * Updates an existing destruction process configuration
     * @param id - The destruction process configuration ID
     * @param updateData - The data to update the destruction process configuration
     * @returns Promise<DestructionProcessConfigEntity> - The updated destruction process configuration
     * @throws NotFoundException - When destruction process configuration is not found
     */
    async update(
        id: string,
        updateData: Partial<DestructionProcessConfigEntity>,
    ): Promise<DestructionProcessConfigEntity> {
        const destructionConfig = await this.findOne(id);
        Object.assign(destructionConfig, updateData);
        return await this.destructionProcessConfigRepository.save(destructionConfig);
    }

    /**
     * Removes a destruction process configuration (soft delete)
     * @param id - The destruction process configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When destruction process configuration is not found
     */
    async remove(id: string): Promise<void> {
        const destructionConfig = await this.findOne(id);
        await this.destructionProcessConfigRepository.delete(id);
    }
}

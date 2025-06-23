import { Injectable, NotFoundException } from '@nestjs/common';
import { RecallProcessConfigRepository } from '../repositories/recall-process-config.repository';
import { RecallProcessConfigEntity } from '../entities/recall-process-config.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class RecallProcessConfigService {
    constructor(private readonly recallProcessConfigRepository: RecallProcessConfigRepository) {}

    /**
     * Creates a new recall process configuration
     * @param createData - The data to create the recall process configuration
     * @returns Promise<RecallProcessConfigEntity> - The created recall process configuration
     * @throws BadRequestException - When validation fails
     */
    async create(createData: Partial<RecallProcessConfigEntity>): Promise<RecallProcessConfigEntity> {
        const recallConfig = this.recallProcessConfigRepository.create(createData);
        return await this.recallProcessConfigRepository.save(recallConfig);
    }

    /**
     * Retrieves all recall process configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<RecallProcessConfigEntity>> - Paginated list of recall process configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<RecallProcessConfigEntity>> {
        const { data, total } = await this.recallProcessConfigRepository.findByClientInformationRecordIdWithPagination(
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
     * Retrieves a single recall process configuration by ID
     * @param id - The recall process configuration ID
     * @returns Promise<RecallProcessConfigEntity> - The recall process configuration
     * @throws NotFoundException - When recall process configuration is not found
     */
    async findOne(id: string): Promise<RecallProcessConfigEntity> {
        const recallConfig = await this.recallProcessConfigRepository.findOne({
            where: { id },
        });

        if (!recallConfig) {
            throw new NotFoundException(`Recall process configuration with ID ${id} not found`);
        }

        return recallConfig;
    }

    /**
     * Updates an existing recall process configuration
     * @param id - The recall process configuration ID
     * @param updateData - The data to update the recall process configuration
     * @returns Promise<RecallProcessConfigEntity> - The updated recall process configuration
     * @throws NotFoundException - When recall process configuration is not found
     */
    async update(id: string, updateData: Partial<RecallProcessConfigEntity>): Promise<RecallProcessConfigEntity> {
        const recallConfig = await this.findOne(id);
        Object.assign(recallConfig, updateData);
        return await this.recallProcessConfigRepository.save(recallConfig);
    }

    /**
     * Removes a recall process configuration (soft delete)
     * @param id - The recall process configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When recall process configuration is not found
     */
    async remove(id: string): Promise<void> {
        const recallConfig = await this.findOne(id);
        await this.recallProcessConfigRepository.delete(id);
    }
} 
import { Injectable, NotFoundException } from '@nestjs/common';
import { DispositionProcessConfigRepository } from '../repositories/disposition-process-config.repository';
import { DispositionProcessConfigEntity } from '../entities/disposition-process-config.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class DispositionProcessConfigService {
    constructor(private readonly dispositionProcessConfigRepository: DispositionProcessConfigRepository) {}

    /**
     * Creates a new disposition process configuration
     * @param createData - The data to create the disposition process configuration
     * @returns Promise<DispositionProcessConfigEntity> - The created disposition process configuration
     * @throws BadRequestException - When validation fails
     */
    async create(createData: Partial<DispositionProcessConfigEntity>): Promise<DispositionProcessConfigEntity> {
        const dispositionConfig = this.dispositionProcessConfigRepository.create(createData);
        return await this.dispositionProcessConfigRepository.save(dispositionConfig);
    }

    /**
     * Retrieves all disposition process configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<DispositionProcessConfigEntity>> - Paginated list of disposition process configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<DispositionProcessConfigEntity>> {
        const { data, total } =
            await this.dispositionProcessConfigRepository.findByClientInformationRecordIdWithPagination(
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
     * Retrieves a single disposition process configuration by ID
     * @param id - The disposition process configuration ID
     * @returns Promise<DispositionProcessConfigEntity> - The disposition process configuration
     * @throws NotFoundException - When disposition process configuration is not found
     */
    async findOne(id: string): Promise<DispositionProcessConfigEntity> {
        const dispositionConfig = await this.dispositionProcessConfigRepository.findOne({
            where: { id },
        });

        if (!dispositionConfig) {
            throw new NotFoundException(`Disposition process configuration with ID ${id} not found`);
        }

        return dispositionConfig;
    }

    /**
     * Updates an existing disposition process configuration
     * @param id - The disposition process configuration ID
     * @param updateData - The data to update the disposition process configuration
     * @returns Promise<DispositionProcessConfigEntity> - The updated disposition process configuration
     * @throws NotFoundException - When disposition process configuration is not found
     */
    async update(
        id: string,
        updateData: Partial<DispositionProcessConfigEntity>,
    ): Promise<DispositionProcessConfigEntity> {
        const dispositionConfig = await this.findOne(id);
        Object.assign(dispositionConfig, updateData);
        return await this.dispositionProcessConfigRepository.save(dispositionConfig);
    }

    /**
     * Removes a disposition process configuration (soft delete)
     * @param id - The disposition process configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When disposition process configuration is not found
     */
    async remove(id: string): Promise<void> {
        const dispositionConfig = await this.findOne(id);
        await this.dispositionProcessConfigRepository.delete(id);
    }
}

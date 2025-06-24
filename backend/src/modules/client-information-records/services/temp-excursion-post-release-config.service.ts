import { Injectable, NotFoundException } from '@nestjs/common';
import { TempExcursionPostReleaseConfigRepository } from '../repositories/temp-excursion-post-release-config.repository';
import { TempExcursionPostReleaseConfigEntity } from '../entities/temp-excursion-post-release-config.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class TempExcursionPostReleaseConfigService {
    constructor(private readonly tempExcursionPostReleaseConfigRepository: TempExcursionPostReleaseConfigRepository) {}

    /**
     * Creates a new temp excursion post release configuration
     * @param createData - The data to create the temp excursion post release configuration
     * @returns Promise<TempExcursionPostReleaseConfigEntity> - The created temp excursion post release configuration
     * @throws BadRequestException - When validation fails
     */
    async create(
        createData: Partial<TempExcursionPostReleaseConfigEntity>,
    ): Promise<TempExcursionPostReleaseConfigEntity> {
        const tempExcursionConfig = this.tempExcursionPostReleaseConfigRepository.create(createData);
        return await this.tempExcursionPostReleaseConfigRepository.save(tempExcursionConfig);
    }

    /**
     * Retrieves all temp excursion post release configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<TempExcursionPostReleaseConfigEntity>> - Paginated list of temp excursion post release configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<TempExcursionPostReleaseConfigEntity>> {
        const { data, total } =
            await this.tempExcursionPostReleaseConfigRepository.findByClientInformationRecordIdWithPagination(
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
     * Retrieves a single temp excursion post release configuration by ID
     * @param id - The temp excursion post release configuration ID
     * @returns Promise<TempExcursionPostReleaseConfigEntity> - The temp excursion post release configuration
     * @throws NotFoundException - When temp excursion post release configuration is not found
     */
    async findOne(id: string): Promise<TempExcursionPostReleaseConfigEntity> {
        const tempExcursionConfig = await this.tempExcursionPostReleaseConfigRepository.findOne({
            where: { id },
        });

        if (!tempExcursionConfig) {
            throw new NotFoundException(`Temp excursion post release configuration with ID ${id} not found`);
        }

        return tempExcursionConfig;
    }

    /**
     * Updates an existing temp excursion post release configuration
     * @param id - The temp excursion post release configuration ID
     * @param updateData - The data to update the temp excursion post release configuration
     * @returns Promise<TempExcursionPostReleaseConfigEntity> - The updated temp excursion post release configuration
     * @throws NotFoundException - When temp excursion post release configuration is not found
     */
    async update(
        id: string,
        updateData: Partial<TempExcursionPostReleaseConfigEntity>,
    ): Promise<TempExcursionPostReleaseConfigEntity> {
        const tempExcursionConfig = await this.findOne(id);
        Object.assign(tempExcursionConfig, updateData);
        return await this.tempExcursionPostReleaseConfigRepository.save(tempExcursionConfig);
    }

    /**
     * Removes a temp excursion post release configuration (soft delete)
     * @param id - The temp excursion post release configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When temp excursion post release configuration is not found
     */
    async remove(id: string): Promise<void> {
        const tempExcursionConfig = await this.findOne(id);
        await this.tempExcursionPostReleaseConfigRepository.delete(id);
    }
}

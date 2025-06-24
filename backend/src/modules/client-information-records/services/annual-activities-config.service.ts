import { Injectable, NotFoundException } from '@nestjs/common';
import { AnnualActivitiesConfigRepository } from '../repositories/annual-activities-config.repository';
import { AnnualActivitiesConfigEntity } from '../entities/annual-activities-config.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class AnnualActivitiesConfigService {
    constructor(private readonly annualActivitiesConfigRepository: AnnualActivitiesConfigRepository) {}

    /**
     * Creates a new annual activities configuration
     * @param createData - The data to create the annual activities configuration
     * @returns Promise<AnnualActivitiesConfigEntity> - The created annual activities configuration
     * @throws BadRequestException - When validation fails
     */
    async create(createData: Partial<AnnualActivitiesConfigEntity>): Promise<AnnualActivitiesConfigEntity> {
        const annualActivitiesConfig = this.annualActivitiesConfigRepository.create(createData);
        return await this.annualActivitiesConfigRepository.save(annualActivitiesConfig);
    }

    /**
     * Retrieves all annual activities configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<AnnualActivitiesConfigEntity>> - Paginated list of annual activities configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<AnnualActivitiesConfigEntity>> {
        const { data, total } =
            await this.annualActivitiesConfigRepository.findByClientInformationRecordIdWithPagination(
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
     * Retrieves a single annual activities configuration by ID
     * @param id - The annual activities configuration ID
     * @returns Promise<AnnualActivitiesConfigEntity> - The annual activities configuration
     * @throws NotFoundException - When annual activities configuration is not found
     */
    async findOne(id: string): Promise<AnnualActivitiesConfigEntity> {
        const annualActivitiesConfig = await this.annualActivitiesConfigRepository.findOne({
            where: { id },
        });

        if (!annualActivitiesConfig) {
            throw new NotFoundException(`Annual activities configuration with ID ${id} not found`);
        }

        return annualActivitiesConfig;
    }

    /**
     * Updates an existing annual activities configuration
     * @param id - The annual activities configuration ID
     * @param updateData - The data to update the annual activities configuration
     * @returns Promise<AnnualActivitiesConfigEntity> - The updated annual activities configuration
     * @throws NotFoundException - When annual activities configuration is not found
     */
    async update(id: string, updateData: Partial<AnnualActivitiesConfigEntity>): Promise<AnnualActivitiesConfigEntity> {
        const annualActivitiesConfig = await this.findOne(id);
        Object.assign(annualActivitiesConfig, updateData);
        return await this.annualActivitiesConfigRepository.save(annualActivitiesConfig);
    }

    /**
     * Removes a annual activities configuration (soft delete)
     * @param id - The annual activities configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When annual activities configuration is not found
     */
    async remove(id: string): Promise<void> {
        const annualActivitiesConfig = await this.findOne(id);
        await this.annualActivitiesConfigRepository.delete(id);
    }
}

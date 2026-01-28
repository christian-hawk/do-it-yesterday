import { Injectable, NotFoundException } from '@nestjs/common';
import { HcLotReleaseConfigRepository } from '../repositories/hc-lot-release-config.repository';
import { HcLotReleaseConfigEntity } from '../entities/hc-lot-release-config.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class HcLotReleaseConfigService {
    constructor(private readonly hcLotReleaseConfigRepository: HcLotReleaseConfigRepository) { }

    /**
     * Creates a new HC lot release configuration
     * @param createData - The data to create the HC lot release configuration
     * @returns Promise<HcLotReleaseConfigEntity> - The created HC lot release configuration
     * @throws BadRequestException - When validation fails
     */
    async create(createData: Partial<HcLotReleaseConfigEntity>): Promise<HcLotReleaseConfigEntity> {
        const hcLotReleaseConfig = this.hcLotReleaseConfigRepository.create(createData);
        return await this.hcLotReleaseConfigRepository.save(hcLotReleaseConfig);
    }

    /**
     * Retrieves all HC lot release configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<HcLotReleaseConfigEntity>> - Paginated list of HC lot release configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<HcLotReleaseConfigEntity>> {
        const { data, total } = await this.hcLotReleaseConfigRepository.findByClientInformationRecordIdWithPagination(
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
     * Retrieves a single HC lot release configuration by ID
     * @param id - The HC lot release configuration ID
     * @returns Promise<HcLotReleaseConfigEntity> - The HC lot release configuration
     * @throws NotFoundException - When HC lot release configuration is not found
     */
    async findOne(id: string): Promise<HcLotReleaseConfigEntity> {
        const hcLotReleaseConfig = await this.hcLotReleaseConfigRepository.findOne({
            where: { id },
        });

        if (!hcLotReleaseConfig) {
            throw new NotFoundException(`HC lot release configuration with ID ${id} not found`);
        }

        return hcLotReleaseConfig;
    }

    /**
     * Updates an existing HC lot release configuration
     * @param id - The HC lot release configuration ID
     * @param updateData - The data to update the HC lot release configuration
     * @returns Promise<HcLotReleaseConfigEntity> - The updated HC lot release configuration
     * @throws NotFoundException - When HC lot release configuration is not found
     */
    async update(id: string, updateData: Partial<HcLotReleaseConfigEntity>): Promise<HcLotReleaseConfigEntity> {
        const hcLotReleaseConfig = await this.findOne(id);
        Object.assign(hcLotReleaseConfig, updateData);
        return await this.hcLotReleaseConfigRepository.save(hcLotReleaseConfig);
    }

    /**
     * Removes a HC lot release configuration (soft delete)
     * @param id - The HC lot release configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When HC lot release configuration is not found
     */
    async remove(id: string): Promise<void> {
        const hcLotReleaseConfig = await this.findOne(id);
        await this.hcLotReleaseConfigRepository.delete(id);
    }
}

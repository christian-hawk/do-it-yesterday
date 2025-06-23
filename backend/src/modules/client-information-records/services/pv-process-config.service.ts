import { Injectable, NotFoundException } from '@nestjs/common';
import { PvProcessConfigRepository } from '../repositories/pv-process-config.repository';
import { PvProcessConfigEntity } from '../entities/pv-process-config.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class PvProcessConfigService {
    constructor(private readonly pvProcessConfigRepository: PvProcessConfigRepository) {}

    /**
     * Creates a new PV process configuration
     * @param createData - The data to create the PV process configuration
     * @returns Promise<PvProcessConfigEntity> - The created PV process configuration
     * @throws BadRequestException - When validation fails
     */
    async create(createData: Partial<PvProcessConfigEntity>): Promise<PvProcessConfigEntity> {
        const pvProcessConfig = this.pvProcessConfigRepository.create(createData);
        return await this.pvProcessConfigRepository.save(pvProcessConfig);
    }

    /**
     * Retrieves all PV process configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<PvProcessConfigEntity>> - Paginated list of PV process configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<PvProcessConfigEntity>> {
        const { data, total } = await this.pvProcessConfigRepository.findByClientInformationRecordIdWithPagination(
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
     * Retrieves a single PV process configuration by ID
     * @param id - The PV process configuration ID
     * @returns Promise<PvProcessConfigEntity> - The PV process configuration
     * @throws NotFoundException - When PV process configuration is not found
     */
    async findOne(id: string): Promise<PvProcessConfigEntity> {
        const pvProcessConfig = await this.pvProcessConfigRepository.findOne({
            where: { id },
        });

        if (!pvProcessConfig) {
            throw new NotFoundException(`PV process configuration with ID ${id} not found`);
        }

        return pvProcessConfig;
    }

    /**
     * Updates an existing PV process configuration
     * @param id - The PV process configuration ID
     * @param updateData - The data to update the PV process configuration
     * @returns Promise<PvProcessConfigEntity> - The updated PV process configuration
     * @throws NotFoundException - When PV process configuration is not found
     */
    async update(id: string, updateData: Partial<PvProcessConfigEntity>): Promise<PvProcessConfigEntity> {
        const pvProcessConfig = await this.findOne(id);
        Object.assign(pvProcessConfig, updateData);
        return await this.pvProcessConfigRepository.save(pvProcessConfig);
    }

    /**
     * Removes a PV process configuration (soft delete)
     * @param id - The PV process configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When PV process configuration is not found
     */
    async remove(id: string): Promise<void> {
        await this.findOne(id);
        await this.pvProcessConfigRepository.delete(id);
    }
}

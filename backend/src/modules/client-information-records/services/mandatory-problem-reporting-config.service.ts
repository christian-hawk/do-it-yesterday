import { Injectable, NotFoundException } from '@nestjs/common';
import { MandatoryProblemReportingConfigRepository } from '../repositories/mandatory-problem-reporting-config.repository';
import { MandatoryProblemReportingConfigEntity } from '../entities/mandatory-problem-reporting-config.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class MandatoryProblemReportingConfigService {
    constructor(
        private readonly mandatoryProblemReportingConfigRepository: MandatoryProblemReportingConfigRepository,
    ) {}

    /**
     * Creates a new mandatory problem reporting configuration
     * @param createData - The data to create the mandatory problem reporting configuration
     * @returns Promise<MandatoryProblemReportingConfigEntity> - The created mandatory problem reporting configuration
     * @throws BadRequestException - When validation fails
     */
    async create(
        createData: Partial<MandatoryProblemReportingConfigEntity>,
    ): Promise<MandatoryProblemReportingConfigEntity> {
        const mandatoryReportingConfig = this.mandatoryProblemReportingConfigRepository.create(createData);
        return await this.mandatoryProblemReportingConfigRepository.save(mandatoryReportingConfig);
    }

    /**
     * Retrieves all mandatory problem reporting configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<MandatoryProblemReportingConfigEntity>> - Paginated list of mandatory problem reporting configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<MandatoryProblemReportingConfigEntity>> {
        const { data, total } =
            await this.mandatoryProblemReportingConfigRepository.findByClientInformationRecordIdWithPagination(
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
     * Retrieves a single mandatory problem reporting configuration by ID
     * @param id - The mandatory problem reporting configuration ID
     * @returns Promise<MandatoryProblemReportingConfigEntity> - The mandatory problem reporting configuration
     * @throws NotFoundException - When mandatory problem reporting configuration is not found
     */
    async findOne(id: string): Promise<MandatoryProblemReportingConfigEntity> {
        const mandatoryReportingConfig = await this.mandatoryProblemReportingConfigRepository.findOne({
            where: { id },
        });

        if (!mandatoryReportingConfig) {
            throw new NotFoundException(`Mandatory problem reporting configuration with ID ${id} not found`);
        }

        return mandatoryReportingConfig;
    }

    /**
     * Updates an existing mandatory problem reporting configuration
     * @param id - The mandatory problem reporting configuration ID
     * @param updateData - The data to update the mandatory problem reporting configuration
     * @returns Promise<MandatoryProblemReportingConfigEntity> - The updated mandatory problem reporting configuration
     * @throws NotFoundException - When mandatory problem reporting configuration is not found
     */
    async update(
        id: string,
        updateData: Partial<MandatoryProblemReportingConfigEntity>,
    ): Promise<MandatoryProblemReportingConfigEntity> {
        const mandatoryReportingConfig = await this.findOne(id);
        Object.assign(mandatoryReportingConfig, updateData);
        return await this.mandatoryProblemReportingConfigRepository.save(mandatoryReportingConfig);
    }

    /**
     * Removes a mandatory problem reporting configuration (soft delete)
     * @param id - The mandatory problem reporting configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When mandatory problem reporting configuration is not found
     */
    async remove(id: string): Promise<void> {
        const mandatoryReportingConfig = await this.findOne(id);
        await this.mandatoryProblemReportingConfigRepository.delete(id);
    }
}

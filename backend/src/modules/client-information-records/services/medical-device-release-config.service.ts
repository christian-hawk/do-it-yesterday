import { Injectable, NotFoundException } from '@nestjs/common';
import { MedicalDeviceReleaseConfigRepository } from '../repositories/medical-device-release-config.repository';
import { MedicalDeviceReleaseConfigEntity } from '../entities/medical-device-release-config.entity';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class MedicalDeviceReleaseConfigService {
    constructor(private readonly medicalDeviceReleaseConfigRepository: MedicalDeviceReleaseConfigRepository) {}

    /**
     * Creates a new medical device release configuration
     * @param createData - The data to create the medical device release configuration
     * @returns Promise<MedicalDeviceReleaseConfigEntity> - The created medical device release configuration
     * @throws BadRequestException - When validation fails
     */
    async create(createData: Partial<MedicalDeviceReleaseConfigEntity>): Promise<MedicalDeviceReleaseConfigEntity> {
        const medicalDeviceConfig = this.medicalDeviceReleaseConfigRepository.create(createData);
        return await this.medicalDeviceReleaseConfigRepository.save(medicalDeviceConfig);
    }

    /**
     * Retrieves all medical device release configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<MedicalDeviceReleaseConfigEntity>> - Paginated list of medical device release configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<MedicalDeviceReleaseConfigEntity>> {
        const { data, total } =
            await this.medicalDeviceReleaseConfigRepository.findByClientInformationRecordIdWithPagination(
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
     * Retrieves a single medical device release configuration by ID
     * @param id - The medical device release configuration ID
     * @returns Promise<MedicalDeviceReleaseConfigEntity> - The medical device release configuration
     * @throws NotFoundException - When medical device release configuration is not found
     */
    async findOne(id: string): Promise<MedicalDeviceReleaseConfigEntity> {
        const medicalDeviceConfig = await this.medicalDeviceReleaseConfigRepository.findOne({
            where: { id },
        });

        if (!medicalDeviceConfig) {
            throw new NotFoundException(`Medical device release configuration with ID ${id} not found`);
        }

        return medicalDeviceConfig;
    }

    /**
     * Updates an existing medical device release configuration
     * @param id - The medical device release configuration ID
     * @param updateData - The data to update the medical device release configuration
     * @returns Promise<MedicalDeviceReleaseConfigEntity> - The updated medical device release configuration
     * @throws NotFoundException - When medical device release configuration is not found
     */
    async update(
        id: string,
        updateData: Partial<MedicalDeviceReleaseConfigEntity>,
    ): Promise<MedicalDeviceReleaseConfigEntity> {
        const medicalDeviceConfig = await this.findOne(id);
        Object.assign(medicalDeviceConfig, updateData);
        return await this.medicalDeviceReleaseConfigRepository.save(medicalDeviceConfig);
    }

    /**
     * Removes a medical device release configuration (soft delete)
     * @param id - The medical device release configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When medical device release configuration is not found
     */
    async remove(id: string): Promise<void> {
        const medicalDeviceConfig = await this.findOne(id);
        await this.medicalDeviceReleaseConfigRepository.delete(id);
    }
}

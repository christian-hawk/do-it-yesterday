import { Injectable, NotFoundException } from '@nestjs/common';
import { ComplaintsProcessConfigRepository } from '../repositories/complaints-process-config.repository';
import { ComplaintsProcessConfigEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class ComplaintsProcessConfigService {
    constructor(private readonly complaintsProcessConfigRepository: ComplaintsProcessConfigRepository) {}

    /**
     * Creates a new complaints process configuration.
     *
     * @param data - Partial complaints process config entity data to create the configuration
     * @returns Promise containing the newly created complaints process config entity
     */
    async create(data: Partial<ComplaintsProcessConfigEntity>): Promise<ComplaintsProcessConfigEntity> {
        const complaintsConfig = this.complaintsProcessConfigRepository.create(data);
        return await this.complaintsProcessConfigRepository.save(complaintsConfig);
    }

    /**
     * Retrieves all complaints process configurations for a specific client information record.
     *
     * @param clientInformationRecordId - The ID of the client information record
     * @param page - Page number for pagination (defaults to 1)
     * @param limit - Number of records per page (defaults to 10)
     * @returns Promise containing paginated complaints process config results with metadata
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page = 1,
        limit = 10,
    ): Promise<PaginatedResult<ComplaintsProcessConfigEntity>> {
        const offset = (page - 1) * limit;
        const [items, totalCount] = await this.complaintsProcessConfigRepository.findAndCountExtended({
            where: { clientInformationRecordId },
            orderBy: { field: 'createdAt', direction: 'DESC' },
            limit,
            offset,
        });

        return {
            items,
            meta: {
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: page,
                limit,
            },
        };
    }

    /**
     * Retrieves a single complaints process configuration by its ID.
     *
     * @param id - The unique identifier of the complaints process configuration to retrieve
     * @returns Promise containing the complaints process config entity with relations
     * @throws {NotFoundException} When complaints process configuration with the specified ID is not found
     */
    async findOne(id: string): Promise<ComplaintsProcessConfigEntity> {
        const complaintsConfig = await this.complaintsProcessConfigRepository.findOneExtended({
            where: { id },
            relations: ['clientInformationRecord'],
        });

        if (!complaintsConfig) {
            throw new NotFoundException(`Complaints process configuration with ID "${id}" not found`);
        }

        return complaintsConfig;
    }

    /**
     * Updates an existing complaints process configuration with new data.
     *
     * @param id - The unique identifier of the complaints process configuration to update
     * @param data - Partial complaints process config entity data to update
     * @returns Promise containing the updated complaints process config entity
     * @throws {NotFoundException} When complaints process configuration with the specified ID is not found
     */
    async update(id: string, data: Partial<ComplaintsProcessConfigEntity>): Promise<ComplaintsProcessConfigEntity> {
        const complaintsConfig = await this.findOne(id);
        Object.assign(complaintsConfig, data);
        return await this.complaintsProcessConfigRepository.save(complaintsConfig);
    }

    /**
     * Removes a complaints process configuration from the database.
     *
     * @param id - The unique identifier of the complaints process configuration to remove
     * @returns Promise that resolves when the complaints process configuration is removed
     * @throws {NotFoundException} When complaints process configuration with the specified ID is not found
     */
    async remove(id: string): Promise<void> {
        const complaintsConfig = await this.findOne(id);
        await this.complaintsProcessConfigRepository.remove(complaintsConfig);
    }
}

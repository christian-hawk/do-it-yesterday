import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { ComplaintsProcessConfigRepository } from '../repositories/complaints-process-config.repository';
import { ComplaintsProcessConfigEntity, ComplaintsProcessConfigSopEntity } from '../entities';
import { SopEntity } from '@qc/modules/sops/entities';
import { PaginatedResult } from '@qc/modules/common';

interface SopRelationshipDto {
    sopId?: string;
    relationshipId?: string;
    _isNew?: boolean;
    [key: string]: any;
}

interface CreateComplaintsConfigData extends Partial<ComplaintsProcessConfigEntity> {
    sops?: SopRelationshipDto[];
}

interface UpdateComplaintsConfigData extends Partial<ComplaintsProcessConfigEntity> {
    sops?: SopRelationshipDto[];
    deletedSopIds?: string[];
}

@Injectable()
export class ComplaintsProcessConfigService {
    constructor(
        private readonly complaintsProcessConfigRepository: ComplaintsProcessConfigRepository,
        private readonly dataSource: DataSource,
        @InjectRepository(SopEntity)
        private readonly sopRepository: Repository<SopEntity>,
    ) { }

    /**
     * Creates a new complaints process configuration.
     *
     * @param data - Partial complaints process config entity data to create the configuration
     * @returns Promise containing the newly created complaints process config entity
     */
    async create(data: CreateComplaintsConfigData): Promise<ComplaintsProcessConfigEntity> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            // Extract sops from data
            const { sops, ...configData } = data;

            // Create the complaints config
            const complaintsConfig = this.complaintsProcessConfigRepository.create(configData);
            const savedConfig = await queryRunner.manager.save(complaintsConfig);

            // Create SOP relationships if provided
            if (sops && sops.length > 0) {
                await this.manageSopRelationships(queryRunner, savedConfig.id, sops);
            }

            await queryRunner.commitTransaction();

            // Return config with SOPs loaded
            return await this.findOne(savedConfig.id);
        } catch (error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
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
            relations: ['clientInformationRecord', 'complaintsProcessConfigSops', 'complaintsProcessConfigSops.sop'],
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
            relations: ['clientInformationRecord', 'complaintsProcessConfigSops', 'complaintsProcessConfigSops.sop'],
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
    async update(id: string, data: UpdateComplaintsConfigData): Promise<ComplaintsProcessConfigEntity> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            // Extract sops and deletedSopIds from data
            const { sops, deletedSopIds, ...configData } = data;

            // Update the complaints config
            const complaintsConfig = await this.findOne(id);
            Object.assign(complaintsConfig, configData);
            await queryRunner.manager.save(complaintsConfig);

            // Handle SOP operations
            if (sops !== undefined || deletedSopIds !== undefined) {
                await this.manageSopRelationshipsWithDeletes(queryRunner, id, sops, deletedSopIds);
            }

            await queryRunner.commitTransaction();

            // Return config with SOPs loaded
            return await this.findOne(id);
        } catch (error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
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

    /**
     * Manages SOP relationships for a complaints process configuration
     */
    private async manageSopRelationships(
        queryRunner: any,
        configId: string,
        sops: SopRelationshipDto[],
    ): Promise<void> {
        // Remove existing relationships
        await queryRunner.manager.delete(ComplaintsProcessConfigSopEntity, { complaintsProcessConfigId: configId });

        // Create new relationships
        for (const sopRel of sops) {
            let sopId = sopRel.sopId || sopRel?.sop?.id;

            if (sopRel._isNew || (typeof (sopRel as any).id === 'string' && (sopRel as any).id.startsWith('temp-'))) {
                const { _isNew, relationshipId, id, sopId: _sopId, sop, ...sopData } = sopRel as any;

                const newSop = queryRunner.manager.create(SopEntity, sopData);
                const savedSop = await queryRunner.manager.save(newSop);
                sopId = savedSop.id;
            } else if (sopId) {
                const { _isNew, relationshipId, id, sopId: _sopId, sop, ...sopData } = sopRel as any;
                if (Object.keys(sopData).length > 0) {
                    await queryRunner.manager.update(SopEntity, sopId, sopData);
                }
            }

            if (sopId) {
                const relationship = queryRunner.manager.create(ComplaintsProcessConfigSopEntity, {
                    complaintsProcessConfigId: configId,
                    sopId,
                });
                await queryRunner.manager.save(relationship);
            }
        }
    }


    private async manageSopRelationshipsWithDeletes(
        queryRunner: any,
        configId: string,
        sops?: SopRelationshipDto[],
        deletedSopIds?: string[],
    ): Promise<void> {
        const currentRelationships = await queryRunner.manager.find(ComplaintsProcessConfigSopEntity, {
            where: { complaintsProcessConfigId: configId },
        });

        const deletedSet = new Set(
            (deletedSopIds || []).filter((x) => typeof x === 'string' && x.trim().length > 0),
        );

        if (sops === undefined) {
            if (deletedSet.size > 0) {
                const relationshipIdsToDelete = currentRelationships
                    .filter((rel) => deletedSet.has(rel.sopId))
                    .map((rel) => rel.id);
                if (relationshipIdsToDelete.length > 0) {
                    await queryRunner.manager.delete(ComplaintsProcessConfigSopEntity, relationshipIdsToDelete);
                }
            }
            return;
        }

        const desiredSopIds = new Set<string>();
        for (const sopRel of sops) {
            let sopId = sopRel.sopId || sopRel?.sop?.id;

            if (sopRel._isNew || (typeof (sopRel as any).id === 'string' && (sopRel as any).id.startsWith('temp-'))) {
                const { _isNew, relationshipId, id, sopId: _sopId, sop, ...sopData } = sopRel as any;
                const newSop = queryRunner.manager.create(SopEntity, sopData);
                const savedSop = await queryRunner.manager.save(newSop);
                sopId = savedSop.id;
            } else if (sopId) {
                const { _isNew, relationshipId, id, sopId: _sopId, sop, ...sopData } = sopRel as any;
                if (Object.keys(sopData).length > 0) {
                    await queryRunner.manager.update(SopEntity, sopId, sopData);
                }
            }

            if (sopId && !deletedSet.has(sopId)) {
                desiredSopIds.add(sopId);
            }
        }

        const relationshipIdsToDelete = currentRelationships
            .filter((rel) => deletedSet.has(rel.sopId) || !desiredSopIds.has(rel.sopId))
            .map((rel) => rel.id);
        const relationshipIdsToDeleteSet = new Set(relationshipIdsToDelete);
        if (relationshipIdsToDelete.length > 0) {
            await queryRunner.manager.delete(ComplaintsProcessConfigSopEntity, relationshipIdsToDelete);
        }

        const remainingSopIds = new Set(
            currentRelationships
                .filter((rel) => !relationshipIdsToDeleteSet.has(rel.id))
                .map((rel) => rel.sopId),
        );

        for (const sopId of desiredSopIds) {
            if (!remainingSopIds.has(sopId)) {
                const relationship = queryRunner.manager.create(ComplaintsProcessConfigSopEntity, {
                    complaintsProcessConfigId: configId,
                    sopId,
                });
                await queryRunner.manager.save(relationship);
                remainingSopIds.add(sopId);
            }
        }
    }
}

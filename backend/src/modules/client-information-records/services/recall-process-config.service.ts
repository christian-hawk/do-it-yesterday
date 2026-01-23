import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RecallProcessConfigRepository } from '../repositories/recall-process-config.repository';
import { RecallProcessConfigEntity, RecallProcessConfigSopEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { SopEntity } from '@qc/modules/sops/entities';

interface SopRelationshipDto {
    sopId?: string;
    relationshipId?: string;
    _isNew?: boolean;
    [key: string]: any;
}

@Injectable()
export class RecallProcessConfigService {
    constructor(
        private readonly recallProcessConfigRepository: RecallProcessConfigRepository,
        private readonly dataSource: DataSource,
    ) { }

    /**
     * Creates a new recall process configuration
     * @param createData - The data to create the recall process configuration
     * @returns Promise<RecallProcessConfigEntity> - The created recall process configuration
     * @throws BadRequestException - When validation fails
     */
    async create(
        data: Partial<RecallProcessConfigEntity> & { sops?: SopRelationshipDto[] },
    ): Promise<RecallProcessConfigEntity> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const { sops, ...recallProcessConfigData } = data;
            const recallConfig = this.recallProcessConfigRepository.create(recallProcessConfigData);
            const savedConfig = await queryRunner.manager.save(recallConfig);

            if (sops && sops.length > 0) {
                await this.manageSopRelationships(queryRunner, savedConfig.id, sops);
            }

            await queryRunner.commitTransaction();
            return this.findOne(savedConfig.id);
        } catch (error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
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
        const recallConfig = await this.recallProcessConfigRepository.findOneExtended({
            where: { id },
            relations: ['clientInformationRecord', 'recallProcessConfigSops', 'recallProcessConfigSops.sop'],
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
    async update(
        id: string,
        data: Partial<RecallProcessConfigEntity> & { sops?: SopRelationshipDto[] },
    ): Promise<RecallProcessConfigEntity> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const { sops, ...updateData } = data;
            const recallConfig = await this.findOne(id);
            Object.assign(recallConfig, updateData);
            await queryRunner.manager.save(recallConfig);

            if (sops !== undefined) {
                await this.manageSopRelationships(queryRunner, id, sops);
            }

            await queryRunner.commitTransaction();
            return this.findOne(id);
        } catch (error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    }

    private async manageSopRelationships(
        queryRunner: any,
        configId: string,
        sops: SopRelationshipDto[],
    ): Promise<void> {
        const currentRelationships = await queryRunner.manager.find(RecallProcessConfigSopEntity, {
            where: { recallProcessConfigId: configId },
        });

        const desiredSopIds = new Set<string>();
        for (const sopRel of sops || []) {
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
                desiredSopIds.add(sopId);
            }
        }

        const relationshipIdsToDelete = currentRelationships
            .filter((rel) => !desiredSopIds.has(rel.sopId))
            .map((rel) => rel.id);
        const relationshipIdsToDeleteSet = new Set(relationshipIdsToDelete);
        if (relationshipIdsToDelete.length > 0) {
            await queryRunner.manager.delete(RecallProcessConfigSopEntity, relationshipIdsToDelete);
        }

        const remainingSopIds = new Set(
            currentRelationships
                .filter((rel) => !relationshipIdsToDeleteSet.has(rel.id))
                .map((rel) => rel.sopId),
        );

        for (const sopId of desiredSopIds) {
            if (!remainingSopIds.has(sopId)) {
                const relationship = queryRunner.manager.create(RecallProcessConfigSopEntity, {
                    recallProcessConfigId: configId,
                    sopId,
                });
                await queryRunner.manager.save(relationship);
                remainingSopIds.add(sopId);
            }
        }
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

    /**
     * Transforms a recall process config entity to DTO format
     * Converts recallProcessConfigSops array to sops array
     * @param entity - The recall process config entity
     * @returns The transformed object ready for DTO serialization
     */
    transformEntityToDto(entity: any): any {
        const transformed = { ...entity };
        if (entity.recallProcessConfigSops) {
            transformed.sops = entity.recallProcessConfigSops.map((configSop: any) => ({
                sop: configSop.sop,
                relationshipId: configSop.id,
            }));
            delete transformed.recallProcessConfigSops;
        }
        return transformed;
    }
}

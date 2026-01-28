import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PvProcessConfigRepository } from '../repositories/pv-process-config.repository';
import { PvProcessConfigEntity, PvProcessConfigSopEntity } from '../entities';
import { SopEntity } from '@qc/modules/sops/entities';

interface SopRelationshipDto {
    sopId?: string;
    relationshipId?: string;
    _isNew?: boolean;
    [key: string]: any;
}
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class PvProcessConfigService {
    constructor(
        private readonly pvProcessConfigRepository: PvProcessConfigRepository,
        private readonly dataSource: DataSource,
    ) { }

    /**
     * Creates a new PV process configuration
     * @param createData - The data to create the PV process configuration
     * @returns Promise<PvProcessConfigEntity> - The created PV process configuration
     * @throws BadRequestException - When validation fails
     */
    async create(
        data: Partial<PvProcessConfigEntity> & { sops?: SopRelationshipDto[] },
    ): Promise<PvProcessConfigEntity> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const { sops, ...pvProcessConfigData } = data;
            const pvProcessConfig = this.pvProcessConfigRepository.create(pvProcessConfigData);
            const savedConfig = await queryRunner.manager.save(pvProcessConfig);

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
        const pvProcessConfig = await this.pvProcessConfigRepository.findOneExtended({
            where: { id },
            relations: ['clientInformationRecord', 'pvProcessConfigSops', 'pvProcessConfigSops.sop'],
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
    async update(
        id: string,
        data: Partial<PvProcessConfigEntity> & { sops?: SopRelationshipDto[] },
    ): Promise<PvProcessConfigEntity> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const { sops, ...updateData } = data;
            const pvProcessConfig = await this.findOne(id);
            Object.assign(pvProcessConfig, updateData);
            await queryRunner.manager.save(pvProcessConfig);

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

    private async manageSopRelationships(
        queryRunner: any,
        configId: string,
        sops: SopRelationshipDto[],
    ): Promise<void> {
        const currentRelationships = await queryRunner.manager.find(PvProcessConfigSopEntity, {
            where: { pvProcessConfigId: configId },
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
            await queryRunner.manager.delete(PvProcessConfigSopEntity, relationshipIdsToDelete);
        }

        const remainingSopIds = new Set(
            currentRelationships
                .filter((rel) => !relationshipIdsToDeleteSet.has(rel.id))
                .map((rel) => rel.sopId),
        );

        for (const sopId of desiredSopIds) {
            if (!remainingSopIds.has(sopId)) {
                const relationship = queryRunner.manager.create(PvProcessConfigSopEntity, {
                    pvProcessConfigId: configId,
                    sopId,
                });
                await queryRunner.manager.save(relationship);
                remainingSopIds.add(sopId);
            }
        }
    }
}

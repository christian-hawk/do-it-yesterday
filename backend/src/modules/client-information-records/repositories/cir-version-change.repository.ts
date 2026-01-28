import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { CirVersionChangeEntity } from '../entities';

@Injectable()
export class CirVersionChangeRepository extends BaseRepository<CirVersionChangeEntity> {
    protected entityAlias = 'cirVersionChange';
    protected allowedIncludeKeys: ReadonlyArray<keyof CirVersionChangeEntity> = [];

    constructor(
        @InjectRepository(CirVersionChangeEntity) repository: Repository<CirVersionChangeEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    /**
     * Find all changes for a specific CIR version
     */
    async findByVersion(clientRecordId: string, versionMajor: number, versionMinor: number): Promise<CirVersionChangeEntity[]> {
        return this.find({
            where: {
                clientInformationRecordId: clientRecordId,
                versionMajor,
                versionMinor,
            },
            order: {
                createdAt: 'ASC',
            },
        });
    }

    /**
     * Find all changes for a CIR across all versions
     */
    async findByClientRecord(clientRecordId: string): Promise<CirVersionChangeEntity[]> {
        return this.find({
            where: {
                clientInformationRecordId: clientRecordId,
            },
            order: {
                versionMajor: 'DESC',
                versionMinor: 'DESC',
                createdAt: 'ASC',
            },
        });
    }

    /**
     * Get changes grouped by version
     */
    async findChangesByVersionGrouped(documentNumber: string): Promise<any> {
        const query = this.createQueryBuilder('change')
            .leftJoinAndSelect('change.clientInformationRecord', 'cir')
            .leftJoinAndSelect('change.creator', 'user')
            .where('cir.document_number = :documentNumber', { documentNumber })
            .andWhere('cir.deleted_at IS NULL')
            .orderBy('change.version_major', 'DESC')
            .addOrderBy('change.version_minor', 'DESC')
            .addOrderBy('change.created_at', 'ASC');

        const changes = await query.getMany();

        // Group by version
        const grouped = changes.reduce((acc, change) => {
            const versionKey = `${change.versionMajor}.${change.versionMinor}`;
            if (!acc[versionKey]) {
                acc[versionKey] = [];
            }
            acc[versionKey].push(change);
            return acc;
        }, {} as Record<string, CirVersionChangeEntity[]>);

        return grouped;
    }
}

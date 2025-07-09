import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { EntityContactEntity } from '../entities';
import { EntityType } from '@qc/shared/enums';

@Injectable()
export class EntityContactRepository extends BaseRepository<EntityContactEntity> {
    protected entityAlias = 'entity_contact';
    protected allowedIncludeKeys: ReadonlyArray<keyof EntityContactEntity> = [];

    constructor(@InjectRepository(EntityContactEntity) repository: Repository<EntityContactEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByEntityIdAndType(entityId: string, entityType: EntityType): Promise<EntityContactEntity[]> {
        return await this.findAllExtended({
            where: { entityId, entityType },
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }

    async findByContactId(contactId: string): Promise<EntityContactEntity[]> {
        return await this.findAllExtended({
            where: { contactId },
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }
}

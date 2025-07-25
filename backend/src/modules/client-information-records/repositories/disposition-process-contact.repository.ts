import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { DispositionProcessContactEntity } from '../entities/disposition-process-contact.entity';

@Injectable()
export class DispositionProcessContactRepository extends BaseRepository<DispositionProcessContactEntity> {
    protected entityAlias = 'dispositionProcessContact';
    protected allowedIncludeKeys: ReadonlyArray<keyof DispositionProcessContactEntity> = [];

    constructor(
        @InjectRepository(DispositionProcessContactEntity)
        repository: Repository<DispositionProcessContactEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByConfigId(dispositionProcessConfigId: string): Promise<DispositionProcessContactEntity[]> {
        return this.find({
            where: { dispositionProcessConfigId },
            relations: ['contact'],
            order: { createdAt: 'ASC' },
        });
    }

    async deleteByConfigId(dispositionProcessConfigId: string): Promise<void> {
        await this.delete({ dispositionProcessConfigId });
    }

    async findByConfigIdAndContactType(
        dispositionProcessConfigId: string,
        contactType: string,
    ): Promise<DispositionProcessContactEntity[]> {
        return this.find({
            where: {
                dispositionProcessConfigId,
                contactType: contactType as any,
            },
            order: { createdAt: 'ASC' },
        });
    }
}

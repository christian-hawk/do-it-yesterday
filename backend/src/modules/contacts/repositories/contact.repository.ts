import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ContactEntity } from '../entities';

@Injectable()
export class ContactRepository extends BaseRepository<ContactEntity> {
    protected entityAlias = 'contact';
    protected allowedIncludeKeys: ReadonlyArray<keyof ContactEntity> = [];

    constructor(@InjectRepository(ContactEntity) repository: Repository<ContactEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}

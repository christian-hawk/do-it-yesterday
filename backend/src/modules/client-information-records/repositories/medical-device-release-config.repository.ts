import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { MedicalDeviceReleaseConfigEntity } from '../entities/medical-device-release-config.entity';

@Injectable()
export class MedicalDeviceReleaseConfigRepository extends BaseRepository<MedicalDeviceReleaseConfigEntity> {
    protected entityAlias = 'medicalDeviceReleaseConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof MedicalDeviceReleaseConfigEntity> = [];

    constructor(
        @InjectRepository(MedicalDeviceReleaseConfigEntity)
        repository: Repository<MedicalDeviceReleaseConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(
        clientInformationRecordId: string,
    ): Promise<MedicalDeviceReleaseConfigEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: MedicalDeviceReleaseConfigEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
}

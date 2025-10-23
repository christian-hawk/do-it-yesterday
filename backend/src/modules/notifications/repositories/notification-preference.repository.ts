import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { NotificationPreferenceEntity, ALLOWED_INCLUDE_KEYS } from '../entities/notification-preference.entity';

@Injectable()
export class NotificationPreferenceRepository extends BaseRepository<NotificationPreferenceEntity> {
    protected entityAlias = 'notificationPreference';
    protected allowedIncludeKeys = ALLOWED_INCLUDE_KEYS;

    constructor(
        @InjectRepository(NotificationPreferenceEntity) repository: Repository<NotificationPreferenceEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    /**
     * Find or create preferences for a user
     *
     * @param userId - User UUID
     * @returns Promise<NotificationPreferenceEntity> - User's preferences
     */
    async findOrCreateForUser(userId: string): Promise<NotificationPreferenceEntity> {
        const existing = await this.findOne({
            where: { userId } as any,
        });

        if (existing) {
            return existing;
        }

        const created = await this.save({
            userId,
        } as any);

        return created;
    }
}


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
     * @returns Promise<NotificationPreferenceEntity> - User's preferences with user relation loaded
     */
    async findOrCreateForUser(userId: string): Promise<NotificationPreferenceEntity> {
        const existing = await this.findOne({
            where: { userId } as any,
            relations: ['user'],
        });

        if (existing) {
            return existing;
        }

        // Create new preferences
        const created = await this.save({
            userId,
        } as any);

        // Fetch with user relation loaded
        const withUser = await this.findOne({
            where: { id: created.id } as any,
            relations: ['user'],
        });

        return withUser!;
    }
}


import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    OneToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { UserEntity } from '@qc/modules/users/entities/user.entity';
import { NotificationCategory, NotificationPriority } from '../enums';

export const ALLOWED_INCLUDE_KEYS: ReadonlyArray<keyof NotificationPreferenceEntity> = [];

export interface EmailPreferences {
    enabled: boolean;
    priorities: NotificationPriority[]; // Which priority levels trigger emails
}

export interface SmsPreferences {
    enabled: boolean;
    priorities: NotificationPriority[]; // Which priority levels trigger SMS
}

export interface NotificationChannels {
    inApp: boolean;
    email: EmailPreferences;
    sms: SmsPreferences;
}

@Entity('notification_preferences')
export class NotificationPreferenceEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'User ID' })
    @Column({ type: 'uuid', unique: true })
    @Index()
    userId: string;

    @ApiProperty({
        example: {
            inApp: true,
            email: { enabled: true, priorities: ['urgent', 'high'] },
            sms: { enabled: false, priorities: ['urgent'] },
        },
        description: 'Enabled notification channels with priority-based configuration',
    })
    @Column({
        type: 'jsonb',
        default: {
            inApp: true,
            email: {
                enabled: true,
                priorities: [NotificationPriority.URGENT, NotificationPriority.HIGH],
            },
            sms: {
                enabled: false,
                priorities: [NotificationPriority.URGENT],
            },
        },
    })
    channels: NotificationChannels;

    @ApiProperty({
        example: ['SYSTEM_SECURITY', 'PROJECT_LIFECYCLE'],
        description: 'Enabled notification categories',
    })
    @Column({
        type: 'text',
        array: true,
        default: [
            NotificationCategory.SYSTEM_SECURITY,
            NotificationCategory.PROJECT_LIFECYCLE,
            NotificationCategory.TASK_MANAGEMENT,
            NotificationCategory.DOCUMENT_WORKFLOW,
            NotificationCategory.SAMPLE_MANAGEMENT,
            NotificationCategory.DEVIATION_COMPLIANCE,
            NotificationCategory.COLLABORATION,
            NotificationCategory.SYSTEM,
        ],
    })
    enabledCategories: NotificationCategory[];

    @ApiProperty({ example: false, description: 'Whether quiet hours are enabled' })
    @Column({ type: 'boolean', default: false })
    quietHoursEnabled: boolean;

    @ApiProperty({ example: '22:00:00', description: 'Quiet hours start time', nullable: true })
    @Column({ type: 'time', nullable: true })
    quietHoursStart: string | null;

    @ApiProperty({ example: '08:00:00', description: 'Quiet hours end time', nullable: true })
    @Column({ type: 'time', nullable: true })
    quietHoursEnd: string | null;

    @ApiProperty({ example: true, description: 'Enable browser desktop notifications' })
    @Column({ type: 'boolean', default: true })
    desktopNotifications: boolean;

    @ApiProperty({ example: true, description: 'Enable notification sounds' })
    @Column({ type: 'boolean', default: true })
    soundEnabled: boolean;

    @ApiProperty({ example: true, description: 'Group notifications by context' })
    @Column({ type: 'boolean', default: true })
    groupByContext: boolean;

    @ApiProperty({ example: true, description: 'Receive daily security digest' })
    @Column({ type: 'boolean', default: true })
    securityDigestEnabled: boolean;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;

    // Relations
    @OneToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: UserEntity;
}


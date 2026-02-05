import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { UserEntity } from '@qc/modules/users/entities/user.entity';
import { NotificationType, NotificationCategory, NotificationPriority } from '../enums';
import { NotificationSecurityEventEntity } from './notification-security-event.entity';

export const ALLOWED_INCLUDE_KEYS: ReadonlyArray<keyof NotificationEntity> = [];

@Entity('notifications')
@Index(['userId', 'createdAt'])
@Index(['userId', 'isRead'])
@Index(['userId', 'isArchived'])
@Index(['category', 'priority'])
@Index(['type'])
export class NotificationEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique notification identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'User ID who receives this notification' })
    @Column({ type: 'uuid' })
    @Index()
    userId: string;

    @ApiProperty({ enum: NotificationType, example: NotificationType.PROJECT_CREATED, description: 'Type of notification' })
    @Column({ type: 'varchar', length: 100 })
    type: NotificationType;

    @ApiProperty({
        enum: NotificationCategory,
        example: NotificationCategory.PROJECT_LIFECYCLE,
        description: 'Notification category',
    })
    @Column({ type: 'varchar', length: 100 })
    category: NotificationCategory;

    @ApiProperty({ enum: NotificationPriority, example: NotificationPriority.HIGH, description: 'Priority level' })
    @Column({ type: 'varchar', length: 20, default: NotificationPriority.NORMAL })
    priority: NotificationPriority;

    @ApiProperty({ example: 'New Project Assigned', description: 'Notification title' })
    @Column({ type: 'varchar', length: 255 })
    title: string;

    @ApiProperty({ example: 'You have been assigned to project "Project X"', description: 'Notification message' })
    @Column({ type: 'text' })
    message: string;

    @ApiProperty({
        example: { projectId: '123', projectName: 'Project X' },
        description: 'Additional metadata in JSON format',
    })
    @Column({ type: 'jsonb', default: {} })
    metadata: Record<string, any>;

    @ApiProperty({ example: '/projects/123', description: 'URL to navigate when notification is clicked', nullable: true })
    @Column({ type: 'varchar', length: 500, nullable: true })
    actionUrl: string | null;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Related entity ID', nullable: true })
    @Column({ type: 'uuid', nullable: true })
    relatedEntityId: string | null;

    @ApiProperty({ example: 'project', description: 'Related entity type (project, task, document, etc.)', nullable: true })
    @Column({ type: 'varchar', length: 100, nullable: true })
    relatedEntityType: string | null;

    @ApiProperty({ example: false, description: 'Whether the notification has been read' })
    @Column({ type: 'boolean', default: false })
    @Index()
    isRead: boolean;

    @ApiProperty({ description: 'Timestamp when notification was marked as read', nullable: true })
    @Column({ type: 'timestamp', nullable: true })
    readAt: Date | null;

    @ApiProperty({ example: false, description: 'Whether the notification has been archived' })
    @Column({ type: 'boolean', default: false })
    isArchived: boolean;

    @ApiProperty({ description: 'Timestamp when notification should expire (for TTL archiving)', nullable: true })
    @Column({ type: 'timestamp', nullable: true })
    @Index()
    expiresAt: Date | null;

    @ApiProperty({ description: 'Timestamp when the notification was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the notification was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;

    // Relations
    @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: UserEntity;

    @OneToMany(() => NotificationSecurityEventEntity, (event) => event.notification)
    securityEvents: NotificationSecurityEventEntity[];
}


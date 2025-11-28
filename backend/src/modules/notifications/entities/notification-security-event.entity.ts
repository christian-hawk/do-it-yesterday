import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { UserEntity } from '@qc/modules/users/entities/user.entity';
import { NotificationEntity } from './notification.entity';
import { SecurityEventType } from '../enums';

export const ALLOWED_INCLUDE_KEYS: ReadonlyArray<keyof NotificationSecurityEventEntity> = [];

@Entity('notification_security_events')
@Index(['timestamp'])
@Index(['severity'])
@Index(['eventType'])
@Index(['userId'])
export class NotificationSecurityEventEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Related notification ID' })
    @Column({ type: 'uuid' })
    notificationId: string;

    @ApiProperty({ example: 'high', description: 'Event severity: critical, high, medium, low' })
    @Column({ type: 'varchar', length: 20 })
    severity: string;

    @ApiProperty({ enum: SecurityEventType, example: SecurityEventType.FAILED_LOGIN, description: 'Type of security event' })
    @Column({ type: 'varchar', length: 100 })
    eventType: SecurityEventType;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'User who triggered the event', nullable: true })
    @Column({ type: 'uuid', nullable: true })
    userId: string | null;

    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'User affected by the event (for permission changes)',
        nullable: true,
    })
    @Column({ type: 'uuid', nullable: true })
    affectedUserId: string | null;

    @ApiProperty({ example: '192.168.1.1', description: 'IP address', nullable: true })
    @Column({ type: 'inet', nullable: true })
    ipAddress: string | null;

    @ApiProperty({ example: 'Mozilla/5.0...', description: 'User agent string', nullable: true })
    @Column({ type: 'text', nullable: true })
    userAgent: string | null;

    @ApiProperty({ example: 'Toronto, Canada', description: 'Geographic location', nullable: true })
    @Column({ type: 'varchar', length: 255, nullable: true })
    location: string | null;

    @ApiProperty({ example: { browser: 'Chrome', os: 'Windows' }, description: 'Device information' })
    @Column({ type: 'jsonb', default: {} })
    deviceInfo: Record<string, any>;

    @ApiProperty({ example: { attemptCount: 3 }, description: 'Additional event details' })
    @Column({ type: 'jsonb', default: {} })
    details: Record<string, any>;

    @ApiProperty({ example: true, description: 'Whether this event requires action' })
    @Column({ type: 'boolean', default: false })
    @Index()
    requiresAction: boolean;

    @ApiProperty({
        example: 'account_locked',
        description: 'Action taken: account_locked, password_reset_required, etc.',
        nullable: true,
    })
    @Column({ type: 'varchar', length: 100, nullable: true })
    actionTaken: string | null;

    @ApiProperty({ description: 'When action was taken', nullable: true })
    @Column({ type: 'timestamp', nullable: true })
    actionTakenAt: Date | null;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'User who took action', nullable: true })
    @Column({ type: 'uuid', nullable: true })
    actionTakenBy: string | null;

    @ApiProperty({ description: 'When the security event occurred' })
    @Column({ type: 'timestamp' })
    @Index()
    timestamp: Date;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    // Relations
    @ManyToOne(() => NotificationEntity, (notification) => notification.securityEvents, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'notification_id' })
    notification: NotificationEntity;

    @ManyToOne(() => UserEntity, { nullable: true })
    @JoinColumn({ name: 'user_id' })
    user: UserEntity | null;

    @ManyToOne(() => UserEntity, { nullable: true })
    @JoinColumn({ name: 'affected_user_id' })
    affectedUser: UserEntity | null;

    @ManyToOne(() => UserEntity, { nullable: true })
    @JoinColumn({ name: 'action_taken_by' })
    actionTakenByUser: UserEntity | null;
}


import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { UserEntity } from '@qc/modules/users';
import { UserAgentEntity } from '@qc/modules/auth/entities/user-agent.entity';
import { AuditAction, AuditActorType, AuditOutcome } from '../enums';

@Entity('audit_logs')
export class AuditLogEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique audit log identifier (UUID)' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Timestamp when the audit event occurred' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    // Actor information
    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'User ID of the actor performing the action (null for system/anonymous)',
        nullable: true,
    })
    @Column({ type: 'uuid', nullable: true })
    actorUserId: string | null;

    @ManyToOne(() => UserEntity, { onDelete: 'SET NULL' })
    @JoinColumn({ name: 'actor_user_id' })
    actorUser: UserEntity;

    @ApiProperty({ enum: AuditActorType, description: 'Type of actor performing the action' })
    @Column({
        type: 'enum',
        enum: AuditActorType,
    })
    actorType: AuditActorType;

    // Subject information
    @ApiProperty({ description: 'Type of subject being acted upon (e.g., "user", "organization", "role")' })
    @Column({ type: 'varchar', length: 100 })
    subjectType: string;

    @ApiProperty({ description: 'ID of the subject being acted upon' })
    @Column({ type: 'varchar', length: 255 })
    subjectId: string;

    // Action information
    @ApiProperty({ enum: AuditAction, description: 'The action that was performed' })
    @Column({
        type: 'enum',
        enum: AuditAction,
    })
    action: AuditAction;

    @ApiProperty({ enum: AuditOutcome, description: 'The outcome of the action' })
    @Column({
        type: 'enum',
        enum: AuditOutcome,
    })
    outcome: AuditOutcome;

    // Request context
    @ApiProperty({ description: 'IP address from which the action was performed' })
    @Column({ type: 'varchar', length: 45, nullable: true })
    ipAddress: string | null;

    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'User Agent ID associated with this audit log',
        nullable: true,
    })
    @Column({ type: 'uuid', nullable: true })
    userAgentId: string | null;

    @ManyToOne(() => UserAgentEntity, { onDelete: 'SET NULL' })
    @JoinColumn({ name: 'user_agent_id' })
    userAgent: UserAgentEntity;

    @ApiProperty({ description: 'Request ID for correlation with application logs', nullable: true })
    @Column({ type: 'varchar', length: 255, nullable: true })
    requestId: string | null;

    @ApiProperty({ description: 'Correlation ID for tracing related operations', nullable: true })
    @Column({ type: 'varchar', length: 255, nullable: true })
    correlationId: string | null;

    // Additional context
    @ApiProperty({ description: 'Additional details about the action', nullable: true })
    @Column({ type: 'jsonb', nullable: true })
    details: Record<string, any> | null;
}

import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    DeleteDateColumn,
} from 'typeorm';
import { UserEntity } from '@qc/modules/users';
import { UserAgentEntity } from './user-agent.entity';
import { AuthLogType } from '../enums/auth-log-type.enum';

@Entity('auth_logs')
export class AuthLogEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique auth log identifier (UUID)' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'User ID associated with this auth log attempt',
    })
    @Column({ type: 'uuid', nullable: true })
    userId: string | null;

    @ManyToOne(() => UserEntity, { onDelete: 'SET NULL' })
    @JoinColumn({ name: 'user_id' })
    user: UserEntity;

    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'User Agent ID associated with this auth log',
    })
    @Column({ type: 'uuid' })
    userAgentId: string;

    @ManyToOne(() => UserAgentEntity)
    @JoinColumn({ name: 'user_agent_id' })
    userAgent: UserAgentEntity;

    @ApiProperty({ description: 'IP address from which the attempt was made' })
    @Column({ type: 'varchar', length: 45, nullable: true })
    ipAddress: string | null;

    @ApiProperty({ description: 'Device fingerprint hash' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    fingerprint: string | null;

    @ApiProperty({ enum: AuthLogType, description: 'Type of auth log entry' })
    @Column({
        type: 'enum',
        enum: AuthLogType,
    })
    type: AuthLogType;

    @ApiProperty({ description: 'Additional details about the auth attempt', nullable: true })
    @Column({ type: 'json', nullable: true })
    details: Record<string, any> | null;

    @ApiProperty({ description: 'Timestamp when the auth log was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted (soft delete)' })
    @DeleteDateColumn({ type: 'timestamp', nullable: true })
    deletedAt: Date | null;
}

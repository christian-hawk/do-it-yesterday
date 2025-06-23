import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
    DeleteDateColumn,
} from 'typeorm';
import { DeviceStatus } from '@qc/shared/enums';
import { UserEntity } from '@qc/modules/users';
import { UserAgentEntity } from './user-agent.entity';

@Entity('auth_devices')
export class DeviceEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique device identifier (UUID)' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'User ID associated with this device',
    })
    @Column({ type: 'uuid' })
    userId: string;

    @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: UserEntity;

    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'User Agent ID associated with this device',
    })
    @Column({ type: 'uuid' })
    userAgentId: string;

    @ManyToOne(() => UserAgentEntity, (userAgent) => userAgent.devices)
    @JoinColumn({ name: 'user_agent_id' })
    userAgent: UserAgentEntity;

    @ApiProperty({ description: 'Device fingerprint hash' })
    @Column({ type: 'varchar', length: 255 })
    fingerprint: string;

    @ApiProperty({ description: 'IP address used for this device' })
    @Column({ type: 'varchar', length: 45 })
    ipAddress: string;

    @ApiProperty({ enum: DeviceStatus, example: DeviceStatus.TRUSTED, description: 'Device trust status' })
    @Column({
        type: 'enum',
        enum: DeviceStatus,
        default: DeviceStatus.PENDING,
    })
    status: DeviceStatus;

    @ApiProperty({ description: 'Device verification code for new devices' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    verificationCode: string | null;

    @ApiProperty({ description: 'Last time this device was used for login' })
    @Column({ type: 'timestamp', nullable: true })
    lastLoginAt: Date | null;

    @ApiProperty({ description: 'Timestamp when the device was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the device was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted' })
    @DeleteDateColumn({ type: 'timestamp' })
    deletedAt: Date;
}

export const DEVICE_ALLOWED_INCLUDE_KEYS: ReadonlyArray<keyof DeviceEntity> = ['verificationCode'];

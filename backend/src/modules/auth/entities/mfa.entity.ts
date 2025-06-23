import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { MfaType, MfaStatus } from '@qc/shared/enums';
import { UserEntity } from '@qc/modules/users';

@Entity('mfa_methods')
export class MfaEntity {
    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'Unique MFA method identifier (UUID)',
    })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'User ID associated with this MFA method',
    })
    @Column({ type: 'uuid' })
    userId: string;

    @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: UserEntity;

    @ApiProperty({ enum: MfaType, example: MfaType.TOTP, description: 'Type of MFA method' })
    @Column({
        type: 'enum',
        enum: MfaType,
    })
    type: MfaType;

    @ApiProperty({ description: 'Secret key for TOTP or phone number for SMS' })
    @Column({ type: 'varchar', length: 255 })
    identifier: string;

    @ApiProperty({ description: 'Encrypted secret data for the MFA method' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    secret: string | null;

    @ApiProperty({ enum: MfaStatus, example: MfaStatus.ACTIVE, description: 'Status of this MFA method' })
    @Column({
        type: 'enum',
        enum: MfaStatus,
        default: MfaStatus.PENDING,
    })
    status: MfaStatus;

    @ApiProperty({ description: 'Is MFA method default' })
    @Column({
        type: 'boolean',
    })
    isDefault: boolean;

    @ApiProperty({ description: 'Last verified date of this MFA method' })
    @Column({ type: 'timestamp', nullable: true })
    lastVerifiedAt: Date | null;

    @ApiProperty({ description: 'Failed verification attempts counter' })
    @Column({ type: 'int', default: 0 })
    failedAttempts: number;

    @ApiProperty({ description: 'Timestamp when the MFA method was locked due to failed attempts', nullable: true })
    @Column({ type: 'timestamp', nullable: true })
    lockedUntil: Date | null;

    @ApiProperty({ description: 'Timestamp when a specific OTP was generated (for SMS)', nullable: true })
    @Column({ type: 'timestamp', nullable: true })
    otpGeneratedAt: Date | null;

    @ApiProperty({ description: 'Timestamp when the MFA method was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the MFA method was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted' })
    @DeleteDateColumn({ type: 'timestamp' })
    deletedAt: Date;
}

export const MFA_ALLOWED_INCLUDE_KEYS: ReadonlyArray<keyof MfaEntity> = ['secret'];

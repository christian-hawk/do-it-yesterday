import { ApiProperty } from '@nestjs/swagger';
import * as argon2 from 'argon2';
import { Exclude } from 'class-transformer';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    Index,
    ManyToMany,
    ManyToOne,
    JoinColumn,
    JoinTable,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { UserRole, UserStatus } from '@qc/shared/enums';
import { User } from '../interfaces';
import { ClientInformationRecordEntity } from '@qc/modules/client-information-records/entities';
import { UserSignatureEntity } from './user-signature.entity';

@Entity('users')
export class UserEntity implements User {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique user identifier (UUID)' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'user@example.com', description: 'User email address (unique)' })
    @Column({ type: 'varchar', length: 255, unique: true })
    @Index()
    email: string;

    @ApiProperty({ example: 'John', description: 'User first name', nullable: true })
    @Column({ type: 'varchar', length: 100, name: 'first_name', nullable: true })
    firstName: string | null;

    @ApiProperty({ example: 'Doe', description: 'User last name', nullable: true })
    @Column({ type: 'varchar', length: 100, name: 'last_name', nullable: true })
    lastName: string | null;

    @Exclude()
    @Column({ type: 'varchar', length: 255, select: false })
    password: string;

    @ApiProperty({ enum: UserRole, example: UserRole.AUDITOR, description: 'User role' })
    @Column({
        type: 'enum',
        enum: UserRole,
        default: UserRole.AUDITOR,
    })
    role: UserRole;

    @ApiProperty({ enum: UserStatus, example: UserStatus.PENDING, description: 'Account status' })
    @Column({
        type: 'enum',
        enum: UserStatus,
        default: UserStatus.PENDING,
    })
    status: UserStatus;

    @Exclude()
    @Column({ type: 'integer', default: 0 })
    failedLoginAttempts: number;

    @Exclude()
    @Column({ type: 'varchar', nullable: true, select: false })
    hashedRefreshToken?: string | null;

    @Exclude()
    @Column({ type: 'text', nullable: true, select: false })
    passwordResetToken?: string | null;

    @Exclude()
    @Column({ type: 'timestamp', name: 'password_changed_at', nullable: true, select: false })
    passwordChangedAt?: Date | null;

    @Exclude()
    @Column({ type: 'varchar', nullable: true, select: false })
    verificationToken?: string | null;

    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'Current active signature ID',
        nullable: true,
    })
    @Column({ type: 'uuid', name: 'current_signature_id', nullable: true })
    currentSignatureId: string | null;

    @ManyToOne(() => UserSignatureEntity, { onDelete: 'SET NULL' })
    @JoinColumn({ name: 'current_signature_id' })
    currentSignature: UserSignatureEntity;

    @ApiProperty({ description: 'Timestamp when the user was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the user was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted' })
    @DeleteDateColumn({ type: 'timestamp' })
    deletedAt: Date;

    @ApiProperty({
        description: 'Client information records that this user has access to',
        type: () => ClientInformationRecordEntity,
        isArray: true,
    })
    @ManyToMany(() => ClientInformationRecordEntity)
    @JoinTable({
        name: 'user_client_access',
        joinColumn: { name: 'user_id', referencedColumnName: 'id' },
        inverseJoinColumn: { name: 'client_information_record_id', referencedColumnName: 'id' },
    })
    accessibleClients: ClientInformationRecordEntity[];

    // Password hashing is now handled by UserService using PasswordHashingService
    // This ensures proper configuration access and service injection

    async comparePassword(attempt: string): Promise<boolean> {
        if (!this.password) {
            throw new Error('Password field not loaded for comparison.');
        }

        try {
            // Check if password is Argon2id hash
            if (this.password.startsWith('$argon2id$')) {
                return await argon2.verify(this.password, attempt);
            }

            // Check if password is bcrypt hash (backward compatibility)
            if (
                this.password.startsWith('$2a$') ||
                this.password.startsWith('$2b$') ||
                this.password.startsWith('$2y$')
            ) {
                const bcrypt = require('bcrypt');
                return await bcrypt.compare(attempt, this.password);
            }

            console.error('Unknown password hash format:', this.password.substring(0, 20) + '...');
            return false;
        } catch (error) {
            console.error('Password verification failed:', error);
            return false;
        }
    }
}

export const ALLOWED_INCLUDE_KEYS: ReadonlyArray<keyof UserEntity> = [
    'password',
    'hashedRefreshToken',
    'passwordResetToken',
    'verificationToken',
    'failedLoginAttempts',
    'passwordChangedAt',
];

import { ApiProperty } from '@nestjs/swagger';
import * as bcrypt from 'bcrypt';
import { Exclude } from 'class-transformer';
import {
    BeforeInsert,
    BeforeUpdate,
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    Index,
    ManyToMany,
    JoinTable,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { UserRole, UserStatus } from '@qc/shared/enums';
import { User } from '../interfaces';
import { ClientInformationRecordEntity } from '@qc/modules/client-information-records/entities';

@Entity('users')
export class UserEntity implements User {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique user identifier (UUID)' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'user@example.com', description: 'User email address (unique)' })
    @Column({ type: 'varchar', length: 255, unique: true })
    @Index()
    email: string;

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
    @Column({ type: 'varchar', nullable: true, select: false })
    passwordResetToken?: string | null;

    @Exclude()
    @Column({ type: 'varchar', nullable: true, select: false })
    verificationToken?: string | null;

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

    @BeforeInsert()
    @BeforeUpdate()
    async hashPassword() {
        if (this.password) {
            const saltRounds = parseInt(process.env.SALT_ROUNDS || '10');
            this.password = await bcrypt.hash(this.password, saltRounds);
        }
    }

    async comparePassword(attempt: string): Promise<boolean> {
        if (!this.password) {
            throw new Error('Password field not loaded for comparison.');
        }
        return bcrypt.compare(attempt, this.password);
    }
}

export const ALLOWED_INCLUDE_KEYS: ReadonlyArray<keyof UserEntity> = [
    'password',
    'hashedRefreshToken',
    'passwordResetToken',
    'verificationToken',
    'failedLoginAttempts',
];

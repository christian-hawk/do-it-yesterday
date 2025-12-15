import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

@Entity('user_signatures')
@Index(['userId', 'version'], { unique: true })
@Index(['isCurrent'])
@Index(['userId', 'isCurrent'], { where: '"is_current" = true' })
export class UserSignatureEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique signature identifier (UUID)' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'User ID' })
    @Column({ type: 'uuid', name: 'user_id' })
    userId: string;

    @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: UserEntity;

    @ApiProperty({ example: 1, description: 'Version number of the signature' })
    @Column({ type: 'integer' })
    version: number;

    @ApiProperty({ example: true, description: 'Whether this is the current active signature for the user' })
    @Column({ type: 'boolean', name: 'is_current', default: false })
    isCurrent: boolean;

    @ApiProperty({ example: 's3://bucket/signatures/user-id/v1/signature.png', description: 'S3 storage URI' })
    @Column({ type: 'varchar', length: 500, name: 'storage_uri' })
    storageUri: string;

    @ApiProperty({ example: 'signature.png', description: 'Original filename' })
    @Column({ type: 'varchar', length: 255, name: 'original_filename' })
    originalFilename: string;

    @ApiProperty({ example: 'image/png', description: 'MIME type of the signature image' })
    @Column({ type: 'varchar', length: 100, name: 'mime_type' })
    mimeType: string;

    @ApiProperty({ example: 12345, description: 'File size in bytes' })
    @Column({ type: 'integer', name: 'file_size' })
    fileSize: number;

    @ApiProperty({ description: 'Timestamp when this signature was superseded by a newer version', nullable: true })
    @Column({ type: 'timestamp', name: 'superseded_at', nullable: true })
    supersededAt: Date | null;

    @ApiProperty({ description: 'Timestamp when the signature was created' })
    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the signature was last updated' })
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;
}

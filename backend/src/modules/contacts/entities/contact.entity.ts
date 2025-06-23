import { ApiProperty } from '@nestjs/swagger';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn, DeleteDateColumn } from 'typeorm';

@Entity('contacts')
export class ContactEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'Jane Smith', description: 'Full name of the contact' })
    @Column({ type: 'varchar', length: 255 })
    fullName: string;

    @ApiProperty({ example: 'Director, Quality and Regulatory (Canada)', description: 'Position/Title of the contact' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    positionTitle: string;

    @ApiProperty({ example: 'jane.smith@acmepharma.com', description: 'Email address' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    email: string;

    @ApiProperty({ example: '+1 800 555 1234', description: 'Phone number' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    phone: string;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted (soft delete)' })
    @DeleteDateColumn({ type: 'timestamp', nullable: true })
    deletedAt: Date | null;
} 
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
import { EntityType } from '@qc/shared/enums';

@Entity('entity_contacts')
export class EntityContactEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Foreign key to Contacts' })
    @Column({ type: 'uuid', name: 'contact_id' })
    contactId: string;

    @ApiProperty({ description: 'ID of the associated entity' })
    @Column({ type: 'uuid', name: 'entity_id' })
    entityId: string;

    @ApiProperty({ enum: EntityType, description: 'Type of entity' })
    @Column({
        type: 'enum',
        enum: EntityType,
        enumName: 'entity_type_enum',
    })
    entityType: EntityType;

    @ApiProperty({ description: 'Role of the contact for that entity/process' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    roleDescription: string;

    @ApiProperty({ example: 'Main Contact Customer Update', description: 'Specific context' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    context: string;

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

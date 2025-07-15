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
import { ProductEntity } from './product.entity';
import { UserEntity } from '@qc/modules/users/entities';

@Entity('change_control_forms')
export class ChangeControlFormsEntity {
    @ApiProperty({ description: 'Unique ID for the CCF' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'CCF-73', description: 'Change Control Form Number' })
    @Column({ type: 'varchar', length: 50, unique: true, name: 'ccf_number' })
    ccfNumber: string;

    @ApiProperty({ description: 'Product ID' })
    @Column({ type: 'uuid', nullable: true, name: 'product_id' })
    productId: string;

    @ApiProperty({ description: 'Product reference', type: () => ProductEntity })
    @ManyToOne(() => ProductEntity)
    @JoinColumn({ name: 'product_id' })
    product: ProductEntity;

    @ApiProperty({ example: 'Label update for new UPC code', description: 'Brief description of the change' })
    @Column({ type: 'text', nullable: true, name: 'description' })
    description: string;

    @ApiProperty({ example: 'Needs to be closed', description: 'Current status of the CCF' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'status' })
    status: string;

    @ApiProperty({ example: '2024-01-15', description: 'Date when CCF was opened' })
    @Column({ type: 'date', nullable: true, name: 'date_opened' })
    dateOpened: Date;

    @ApiProperty({ example: null, description: 'Date when CCF was closed' })
    @Column({ type: 'date', nullable: true, name: 'date_closed' })
    dateClosed: Date;

    @ApiProperty({ description: 'Responsible person ID' })
    @Column({ type: 'uuid', nullable: true, name: 'responsible_person_id' })
    responsiblePersonId: string;

    @ApiProperty({ description: 'Responsible person reference', type: () => UserEntity })
    @ManyToOne(() => UserEntity)
    @JoinColumn({ name: 'responsible_person_id' })
    responsiblePerson: UserEntity;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted (soft delete)' })
    @DeleteDateColumn({ type: 'timestamp', nullable: true, name: 'deleted_at' })
    deletedAt: Date | null;
} 
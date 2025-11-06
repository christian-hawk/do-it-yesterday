import { ApiProperty } from '@nestjs/swagger';
import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ShipmentDocumentEntity } from './shipment-document.entity';

/**
 * Stores validation results for parsed document fields
 * Used to track cross-verification against Master Product Database and Client Information Records
 */
@Entity('document_field_validations')
export class DocumentFieldValidationEntity {
    @ApiProperty({ description: 'Unique identifier for validation record' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Document being validated' })
    @Column({ type: 'uuid', name: 'document_id' })
    documentId: string;

    @ManyToOne(() => ShipmentDocumentEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'document_id' })
    document: ShipmentDocumentEntity;

    @ApiProperty({ description: 'Field key being validated (e.g., metadata.product_name)' })
    @Column({ type: 'text', name: 'field_key' })
    fieldKey: string;

    @ApiProperty({ description: 'Type of validation performed' })
    @Column({ type: 'varchar', length: 50, name: 'validation_type' })
    validationType: string;

    @ApiProperty({ description: 'Whether validation passed' })
    @Column({ type: 'boolean', name: 'is_valid' })
    isValid: boolean;

    @ApiProperty({ description: 'Severity of validation issue' })
    @Column({ type: 'varchar', length: 20 })
    severity: 'error' | 'warning' | 'info';

    @ApiProperty({ description: 'Confidence level of validation' })
    @Column({ type: 'varchar', length: 20, nullable: true })
    confidence: 'high' | 'medium' | 'low' | null;

    @ApiProperty({ description: 'Human-readable validation message' })
    @Column({ type: 'text' })
    message: string;

    @ApiProperty({ description: 'Expected value from master data' })
    @Column({ type: 'text', nullable: true, name: 'expected_value' })
    expectedValue: string | null;

    @ApiProperty({ description: 'Actual parsed value' })
    @Column({ type: 'text', nullable: true, name: 'actual_value' })
    actualValue: string | null;

    @ApiProperty({ description: 'Whether issue can be auto-fixed' })
    @Column({ type: 'boolean', default: false, name: 'auto_fixable' })
    autoFixable: boolean;

    @ApiProperty({ description: 'JSON array of suggestions for resolving issue' })
    @Column({ type: 'jsonb', nullable: true })
    suggestions: string[] | null;

    @ApiProperty({ description: 'Additional metadata about validation' })
    @Column({ type: 'jsonb', nullable: true })
    metadata: Record<string, any> | null;

    @ApiProperty({ description: 'When validation was performed' })
    @Column({ type: 'timestamp', name: 'validated_at' })
    validatedAt: Date;

    @ApiProperty({ description: 'Timestamp when record was created' })
    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;
}

import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

/**
 * Migration: Add Field Validation Infrastructure (Phase 1)
 *
 * This migration adds the core infrastructure for cross-verifying parsed document fields
 * against the Master Product Database and Client Information Records.
 *
 * Changes:
 * 1. Create document_field_validations table
 * 2. Add validation tracking columns to shipments table
 * 3. Add appropriate indexes for query performance
 */
export class AddFieldValidationInfrastructure1729468800000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // 1. Create document_field_validations table
        await queryRunner.createTable(
            new Table({
                name: 'document_field_validations',
                columns: [
                    {
                        name: 'id',
                        type: 'uuid',
                        isPrimary: true,
                        generationStrategy: 'uuid',
                        default: 'gen_random_uuid()',
                    },
                    {
                        name: 'document_id',
                        type: 'uuid',
                        isNullable: false,
                    },
                    {
                        name: 'field_key',
                        type: 'text',
                        isNullable: false,
                    },
                    {
                        name: 'validation_type',
                        type: 'varchar',
                        length: '50',
                        isNullable: false,
                    },
                    {
                        name: 'is_valid',
                        type: 'boolean',
                        isNullable: false,
                    },
                    {
                        name: 'severity',
                        type: 'varchar',
                        length: '20',
                        isNullable: false,
                    },
                    {
                        name: 'confidence',
                        type: 'varchar',
                        length: '20',
                        isNullable: true,
                    },
                    {
                        name: 'message',
                        type: 'text',
                        isNullable: false,
                    },
                    {
                        name: 'expected_value',
                        type: 'text',
                        isNullable: true,
                    },
                    {
                        name: 'actual_value',
                        type: 'text',
                        isNullable: true,
                    },
                    {
                        name: 'auto_fixable',
                        type: 'boolean',
                        default: false,
                    },
                    {
                        name: 'suggestions',
                        type: 'jsonb',
                        isNullable: true,
                    },
                    {
                        name: 'metadata',
                        type: 'jsonb',
                        isNullable: true,
                    },
                    {
                        name: 'validated_at',
                        type: 'timestamp',
                        isNullable: false,
                    },
                    {
                        name: 'created_at',
                        type: 'timestamp',
                        default: 'now()',
                    },
                ],
            }),
            true,
        );

        // 2. Add foreign key for document_id
        await queryRunner.createForeignKey(
            'document_field_validations',
            new TableForeignKey({
                columnNames: ['document_id'],
                referencedTableName: 'shipment_documents',
                referencedColumnNames: ['id'],
                onDelete: 'CASCADE',
            }),
        );

        // 3. Add indexes for performance
        await queryRunner.createIndex(
            'document_field_validations',
            new TableIndex({
                name: 'idx_validations_document',
                columnNames: ['document_id'],
            }),
        );

        await queryRunner.createIndex(
            'document_field_validations',
            new TableIndex({
                name: 'idx_validations_severity',
                columnNames: ['severity'],
            }),
        );

        await queryRunner.createIndex(
            'document_field_validations',
            new TableIndex({
                name: 'idx_validations_type',
                columnNames: ['validation_type'],
            }),
        );

        await queryRunner.createIndex(
            'document_field_validations',
            new TableIndex({
                name: 'idx_validations_field_key',
                columnNames: ['field_key'],
            }),
        );

        await queryRunner.createIndex(
            'document_field_validations',
            new TableIndex({
                name: 'idx_validations_valid',
                columnNames: ['is_valid'],
            }),
        );

        // 4. Add validation tracking columns to shipments table
        await queryRunner.query(`
            ALTER TABLE shipments
            ADD COLUMN validation_errors_count INT DEFAULT 0,
            ADD COLUMN validation_warnings_count INT DEFAULT 0,
            ADD COLUMN last_validated_at TIMESTAMP;
        `);

        // 5. Add index on last_validated_at
        await queryRunner.createIndex(
            'shipments',
            new TableIndex({
                name: 'idx_shipments_last_validated',
                columnNames: ['last_validated_at'],
            }),
        );

        // 6. Add comment to table for documentation
        await queryRunner.query(`
            COMMENT ON TABLE document_field_validations IS
            'Stores validation results for parsed document fields against Master Product Database and Client Information Records';
        `);

        await queryRunner.query(`
            COMMENT ON COLUMN shipments.validation_errors_count IS
            'Count of validation errors across all documents in shipment';
        `);

        await queryRunner.query(`
            COMMENT ON COLUMN shipments.validation_warnings_count IS
            'Count of validation warnings across all documents in shipment';
        `);

        await queryRunner.query(`
            COMMENT ON COLUMN shipments.last_validated_at IS
            'Timestamp of last validation run for shipment';
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Remove indexes from shipments table
        await queryRunner.dropIndex('shipments', 'idx_shipments_last_validated');

        // Remove validation columns from shipments table
        await queryRunner.query(`
            ALTER TABLE shipments
            DROP COLUMN validation_errors_count,
            DROP COLUMN validation_warnings_count,
            DROP COLUMN last_validated_at;
        `);

        // Get table to ensure it exists before trying to drop indexes/FKs
        const table = await queryRunner.getTable('document_field_validations');

        if (table) {
            // Remove indexes from document_field_validations
            await queryRunner.dropIndex('document_field_validations', 'idx_validations_valid');
            await queryRunner.dropIndex('document_field_validations', 'idx_validations_field_key');
            await queryRunner.dropIndex('document_field_validations', 'idx_validations_type');
            await queryRunner.dropIndex('document_field_validations', 'idx_validations_severity');
            await queryRunner.dropIndex('document_field_validations', 'idx_validations_document');

            // Drop foreign key
            const foreignKey = table.foreignKeys.find((fk) => fk.columnNames.indexOf('document_id') !== -1);
            if (foreignKey) {
                await queryRunner.dropForeignKey('document_field_validations', foreignKey);
            }

            // Drop table
            await queryRunner.dropTable('document_field_validations');
        }
        await queryRunner.query(`DROP TABLE IF EXISTS document_parsed_fields`);
        await queryRunner.query(`DROP TABLE IF EXISTS document_field_validations`);
        await queryRunner.query(`DROP TABLE IF EXISTS lots`);
        await queryRunner.query(`DROP TABLE IF EXISTS shipments`);

    }
}

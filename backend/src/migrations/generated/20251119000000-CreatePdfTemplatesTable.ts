import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreatePdfTemplatesTable20251119000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(
            new Table({
                name: 'pdf_templates',
                columns: [
                    {
                        name: 'id',
                        type: 'uuid',
                        isPrimary: true,
                        generationStrategy: 'uuid',
                        default: 'uuid_generate_v4()',
                    },
                    {
                        name: 'customer_id',
                        type: 'uuid',
                        isNullable: false,
                    },
                    {
                        name: 'template_type',
                        type: 'varchar',
                        length: '100',
                        isNullable: false,
                    },
                    {
                        name: 'template_name',
                        type: 'varchar',
                        length: '255',
                        isNullable: false,
                    },
                    {
                        name: 'html_template_path',
                        type: 'text',
                        isNullable: false,
                    },
                    {
                        name: 'config_path',
                        type: 'text',
                        isNullable: false,
                    },
                    {
                        name: 'version',
                        type: 'varchar',
                        length: '50',
                        default: "'1.0.0'",
                    },
                    {
                        name: 'is_active',
                        type: 'boolean',
                        default: true,
                    },
                    {
                        name: 'description',
                        type: 'text',
                        isNullable: true,
                    },
                    {
                        name: 'created_at',
                        type: 'timestamp',
                        default: 'CURRENT_TIMESTAMP',
                    },
                    {
                        name: 'updated_at',
                        type: 'timestamp',
                        default: 'CURRENT_TIMESTAMP',
                    },
                ],
            }),
            true,
        );

        // Create index on customer_id and template_type for faster lookups
        await queryRunner.createIndex(
            'pdf_templates',
            new TableIndex({
                name: 'IDX_PDF_TEMPLATES_CUSTOMER_TYPE',
                columnNames: ['customer_id', 'template_type'],
            }),
        );

        // Create unique constraint on customer_id + template_type + is_active
        // This ensures only one active template per customer per type
        await queryRunner.createIndex(
            'pdf_templates',
            new TableIndex({
                name: 'IDX_PDF_TEMPLATES_UNIQUE_ACTIVE',
                columnNames: ['customer_id', 'template_type', 'is_active'],
                isUnique: true,
                where: 'is_active = true',
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropIndex('pdf_templates', 'IDX_PDF_TEMPLATES_UNIQUE_ACTIVE');
        await queryRunner.dropIndex('pdf_templates', 'IDX_PDF_TEMPLATES_CUSTOMER_TYPE');
        await queryRunner.dropTable('pdf_templates');
    }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUniqueConstraintForPdfTemplateSeeding20251124210202 implements MigrationInterface {
    name = 'AddUniqueConstraintForPdfTemplateSeeding20251124210202';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add unique constraint on customer_id + template_type for upsert operations
        // This allows seeding scripts to update existing templates based on business key
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_PDF_TEMPLATES_CUSTOMER_TYPE_UNIQUE"
            ON "pdf_templates" ("customer_id", "template_type")
            WHERE customer_id IS NOT NULL
        `);

        // Also add unique constraint for NULL customer_id (default templates)
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_PDF_TEMPLATES_DEFAULT_TYPE_UNIQUE"
            ON "pdf_templates" ("template_type")
            WHERE customer_id IS NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_PDF_TEMPLATES_DEFAULT_TYPE_UNIQUE"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_PDF_TEMPLATES_CUSTOMER_TYPE_UNIQUE"`);
    }
}

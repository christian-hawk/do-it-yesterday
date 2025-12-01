import { MigrationInterface, QueryRunner } from 'typeorm';

export class MakeCustomerIdNullableInPdfTemplates20251201132424 implements MigrationInterface {
    name = 'MakeCustomerIdNullableInPdfTemplates20251201132424';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Drop existing indexes that depend on customer_id NOT NULL constraint
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_PDF_TEMPLATES_UNIQUE_ACTIVE"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_PDF_TEMPLATES_CUSTOMER_TYPE"`);

        // Make customer_id nullable to support default templates
        await queryRunner.query(`ALTER TABLE "pdf_templates" ALTER COLUMN "customer_id" DROP NOT NULL`);

        // Recreate index for customer lookups (works with NULL values)
        await queryRunner.query(
            `CREATE INDEX "IDX_PDF_TEMPLATES_CUSTOMER_TYPE" ON "pdf_templates" ("customer_id", "template_type")`,
        );

        // Create unique partial index for customer-specific templates
        await queryRunner.query(
            `CREATE UNIQUE INDEX "IDX_PDF_TEMPLATES_UNIQUE_CUSTOMER_ACTIVE"
             ON "pdf_templates" ("customer_id", "template_type")
             WHERE "is_active" = true AND "customer_id" IS NOT NULL`,
        );

        // Create unique partial index for default templates (customer_id IS NULL)
        await queryRunner.query(
            `CREATE UNIQUE INDEX "IDX_PDF_TEMPLATES_UNIQUE_DEFAULT_ACTIVE"
             ON "pdf_templates" ("template_type")
             WHERE "is_active" = true AND "customer_id" IS NULL`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop the new partial indexes
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_PDF_TEMPLATES_UNIQUE_DEFAULT_ACTIVE"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_PDF_TEMPLATES_UNIQUE_CUSTOMER_ACTIVE"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_PDF_TEMPLATES_CUSTOMER_TYPE"`);

        // Make customer_id NOT NULL again (Note: this will fail if there are NULL values in the table)
        await queryRunner.query(`ALTER TABLE "pdf_templates" ALTER COLUMN "customer_id" SET NOT NULL`);

        // Recreate original indexes
        await queryRunner.query(
            `CREATE INDEX "IDX_PDF_TEMPLATES_CUSTOMER_TYPE" ON "pdf_templates" ("customer_id", "template_type")`,
        );
        await queryRunner.query(
            `CREATE UNIQUE INDEX "IDX_PDF_TEMPLATES_UNIQUE_ACTIVE"
             ON "pdf_templates" ("customer_id", "template_type", "is_active")
             WHERE "is_active" = true`,
        );
    }
}

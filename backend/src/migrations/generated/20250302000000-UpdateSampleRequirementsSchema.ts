import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateSampleRequirementsSchema20250302000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Rename existing columns
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            RENAME COLUMN "qty_for_testing" TO "qty_for_full_testing";
        `);

        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            RENAME COLUMN "qty_for_retains" TO "qty_for_retains_full";
        `);

        // Add new columns
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            ADD COLUMN IF NOT EXISTS "qty_for_packaging_id" varchar(100) NULL,
            ADD COLUMN IF NOT EXISTS "qty_for_lab_testing" varchar(100) NULL,
            ADD COLUMN IF NOT EXISTS "qty_for_retains_id" varchar(100) NULL,
            ADD COLUMN IF NOT EXISTS "qty_for_retains_lab" varchar(100) NULL,
            ADD COLUMN IF NOT EXISTS "note_for_id_testing" text NULL;
        `);

    }

    public async down(queryRunner: QueryRunner): Promise<void> {

        // Drop new columns
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            DROP COLUMN IF EXISTS "qty_for_packaging_id",
            DROP COLUMN IF EXISTS "qty_for_lab_testing",
            DROP COLUMN IF EXISTS "qty_for_retains_id",
            DROP COLUMN IF EXISTS "qty_for_retains_lab";
        `);

        // Rename columns back
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            RENAME COLUMN "qty_for_retains_full" TO "qty_for_retains";
        `);

        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            RENAME COLUMN "qty_for_full_testing" TO "qty_for_testing";
        `);
    }
}

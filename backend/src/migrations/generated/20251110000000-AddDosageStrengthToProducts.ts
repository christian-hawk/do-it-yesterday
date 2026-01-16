import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDosageStrengthToProducts20251110000000 implements MigrationInterface {
    name = 'AddDosageStrengthToProducts20251110000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add dosage_strength column to products table
        await queryRunner.query(`
            ALTER TABLE "products"
            ADD COLUMN "dosage_strength" text
        `);

        // Add comment to explain the column
        await queryRunner.query(`
            COMMENT ON COLUMN "products"."dosage_strength" IS 'Dosage strength and concentration (e.g., 80mg/ml (200 mg/2.5 mL)). Extracted separately from active_ingredient in the MPD schema.'
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Remove dosage_strength column
        await queryRunner.query(`
            ALTER TABLE "products"
            DROP COLUMN IF EXISTS "dosage_strength"
        `);
    }
}

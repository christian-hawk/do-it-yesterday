import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateDeviationsTable20251201200012 implements MigrationInterface {
    name = 'UpdateDeviationsTable20251201200012';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Rename table from deviations to product_deviations (only if deviations exists and product_deviations doesn't)
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.tables
                    WHERE table_name = 'deviations'
                    AND table_schema = 'public'
                ) AND NOT EXISTS (
                    SELECT 1 FROM information_schema.tables
                    WHERE table_name = 'product_deviations'
                    AND table_schema = 'public'
                ) THEN
                    ALTER TABLE "deviations" RENAME TO "product_deviations";
                END IF;
            END $$;
        `);

        // Add deviation_number column
        await queryRunner.query(`
            ALTER TABLE "product_deviations"
            ADD COLUMN IF NOT EXISTS "deviation_number" varchar(50) UNIQUE
        `);

        // Add missing columns
        await queryRunner.query(`
            ALTER TABLE "product_deviations"
            ADD COLUMN IF NOT EXISTS "reference_note" text,
            ADD COLUMN IF NOT EXISTS "date_opened" date,
            ADD COLUMN IF NOT EXISTS "date_closed" date,
            ADD COLUMN IF NOT EXISTS "impact" text,
            ADD COLUMN IF NOT EXISTS "resolution" text
        `);

        // Make status nullable and remove default
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'product_deviations'
                    AND column_name = 'status'
                ) THEN
                    ALTER TABLE "product_deviations"
                    ALTER COLUMN "status" DROP DEFAULT,
                    ALTER COLUMN "status" DROP NOT NULL;
                END IF;
            END $$;
        `);

        // Drop old columns that are no longer used
        await queryRunner.query(`
            ALTER TABLE "product_deviations"
            DROP COLUMN IF EXISTS "deviation_type",
            DROP COLUMN IF EXISTS "severity",
            DROP COLUMN IF EXISTS "root_cause",
            DROP COLUMN IF EXISTS "corrective_action",
            DROP COLUMN IF EXISTS "preventive_action"
        `);

        // Note: Constraint renaming is optional and skipped to avoid errors
        // The table already exists as product_deviations, so constraints are likely already correct
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Rename constraints back
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'PK_product_deviations'
                ) THEN
                    ALTER TABLE "product_deviations"
                    RENAME CONSTRAINT "PK_product_deviations" TO "PK_deviations";
                END IF;

                IF EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_product_deviations_product_id'
                ) THEN
                    ALTER TABLE "product_deviations"
                    RENAME CONSTRAINT "FK_product_deviations_product_id" TO "FK_deviations_product_id";
                END IF;

                IF EXISTS (
                    SELECT 1 FROM information_schema.statistics
                    WHERE index_name = 'IDX_product_deviations_product_id'
                ) THEN
                    ALTER INDEX "IDX_product_deviations_product_id" RENAME TO "IDX_deviations_product_id";
                END IF;
            END $$;
        `);

        // Add back old columns
        await queryRunner.query(`
            ALTER TABLE "product_deviations"
            ADD COLUMN "deviation_type" varchar(100),
            ADD COLUMN "severity" varchar(50),
            ADD COLUMN "root_cause" text,
            ADD COLUMN "corrective_action" text,
            ADD COLUMN "preventive_action" text
        `);

        // Restore status constraints
        await queryRunner.query(`
            ALTER TABLE "product_deviations"
            ALTER COLUMN "status" SET DEFAULT 'OPEN',
            ALTER COLUMN "status" SET NOT NULL
        `);

        // Remove added columns
        await queryRunner.query(`
            ALTER TABLE "product_deviations"
            DROP COLUMN IF EXISTS "deviation_number",
            DROP COLUMN IF EXISTS "reference_note",
            DROP COLUMN IF EXISTS "date_opened",
            DROP COLUMN IF EXISTS "date_closed",
            DROP COLUMN IF EXISTS "impact",
            DROP COLUMN IF EXISTS "resolution"
        `);

        // Rename table back
        await queryRunner.query(`
            ALTER TABLE "product_deviations" RENAME TO "deviations"
        `);
    }
}

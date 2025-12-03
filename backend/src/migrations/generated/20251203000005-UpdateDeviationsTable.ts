import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateDeviationsTable20251203000005 implements MigrationInterface {
    name = 'UpdateDeviationsTable20251203000005';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Drop old foreign key for product_id if exists
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_deviations_product_id'
                ) THEN
                    ALTER TABLE "deviations"
                    DROP CONSTRAINT "FK_deviations_product_id";
                END IF;
            END $$;
        `);

        // Drop old columns if they exist
        await queryRunner.query(`
            ALTER TABLE "deviations"
            DROP COLUMN IF EXISTS "product_id",
            DROP COLUMN IF EXISTS "deviation_type",
            DROP COLUMN IF EXISTS "severity",
            DROP COLUMN IF EXISTS "root_cause",
            DROP COLUMN IF EXISTS "corrective_action",
            DROP COLUMN IF EXISTS "preventive_action"
        `);

        // Add shipment_id column if missing
        await queryRunner.query(`
            ALTER TABLE "deviations"
            ADD COLUMN IF NOT EXISTS "shipment_id" uuid
        `);

        // Add new columns if missing
        await queryRunner.query(`
            ALTER TABLE "deviations"
            ADD COLUMN IF NOT EXISTS "source" text,
            ADD COLUMN IF NOT EXISTS "deviation_number" text,
            ADD COLUMN IF NOT EXISTS "title" text,
            ADD COLUMN IF NOT EXISTS "opened_at" date,
            ADD COLUMN IF NOT EXISTS "closed_at" date
        `);

        // Add foreign key for shipment_id
        await queryRunner.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_deviations_shipment_id'
                ) THEN
                    ALTER TABLE "deviations"
                    ADD CONSTRAINT "FK_deviations_shipment_id"
                    FOREIGN KEY ("shipment_id") 
                    REFERENCES "shipments"("id") 
                    ON DELETE CASCADE;
                END IF;
            END $$;
        `);

        // Drop old index if exists
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_deviations_product_id"`);

        // Create new index on shipment_id
        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS "IDX_deviations_shipment_id" 
            ON "deviations" ("shipment_id")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop index
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_deviations_shipment_id"`);

        // Drop foreign key
        await queryRunner.query(`
            ALTER TABLE "deviations" 
            DROP CONSTRAINT IF EXISTS "FK_deviations_shipment_id"
        `);

        // Remove new columns
        await queryRunner.query(`
            ALTER TABLE "deviations"
            DROP COLUMN IF EXISTS "closed_at",
            DROP COLUMN IF EXISTS "opened_at",
            DROP COLUMN IF EXISTS "title",
            DROP COLUMN IF EXISTS "deviation_number",
            DROP COLUMN IF EXISTS "source",
            DROP COLUMN IF EXISTS "shipment_id"
        `);

        // Add back old columns
        await queryRunner.query(`
            ALTER TABLE "deviations"
            ADD COLUMN IF NOT EXISTS "product_id" uuid,
            ADD COLUMN IF NOT EXISTS "deviation_type" varchar(100),
            ADD COLUMN IF NOT EXISTS "severity" varchar(50),
            ADD COLUMN IF NOT EXISTS "root_cause" text,
            ADD COLUMN IF NOT EXISTS "corrective_action" text,
            ADD COLUMN IF NOT EXISTS "preventive_action" text
        `);

        // Add back old foreign key
        await queryRunner.query(`
            ALTER TABLE "deviations"
            ADD CONSTRAINT "FK_deviations_product_id"
            FOREIGN KEY ("product_id") 
            REFERENCES "products"("id") 
            ON DELETE CASCADE
        `);

        // Add back old index
        await queryRunner.query(`
            CREATE INDEX "IDX_deviations_product_id" 
            ON "deviations" ("product_id")
        `);
    }
}

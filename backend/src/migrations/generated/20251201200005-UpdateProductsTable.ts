import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateProductsTable20251201200005 implements MigrationInterface {
    name = 'UpdateProductsTable20251201200005';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create enum types if they don't exist
        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE dosage_form_enum AS ENUM (
                    'Tablet',
                    'Capsule',
                    'Liquid',
                    'Cream',
                    'Ointment',
                    'Gel',
                    'Powder',
                    'Injection',
                    'Suppository',
                    'Patch',
                    'Spray',
                    'Drops',
                    'Other'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE size_unit_enum AS ENUM (
                    'ML',
                    'L',
                    'MG',
                    'G',
                    'KG',
                    'Units',
                    'Tablets',
                    'Capsules',
                    'Other'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE schedule_enum AS ENUM (
                    'Rx',
                    'OTC',
                    'NHP',
                    'I',
                    'II',
                    'III',
                    'Unscheduled'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE discontinuation_status_enum AS ENUM (
                    'Active',
                    'Discontinued',
                    'On Hold',
                    'Pending Approval',
                    'Inactive'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        // Add missing columns to products table
        await queryRunner.query(`
            ALTER TABLE "products"
            ADD COLUMN IF NOT EXISTS "dosage_strength" text,
            ADD COLUMN IF NOT EXISTS "mah_organization_id" uuid,
            ADD COLUMN IF NOT EXISTS "current_status_notes" text,
            ADD COLUMN IF NOT EXISTS "discontinuation_notes" text,
            ADD COLUMN IF NOT EXISTS "upc_gtin" varchar(50),
            ADD COLUMN IF NOT EXISTS "batch_sizes" text,
            ADD COLUMN IF NOT EXISTS "on_hold_details" text,
            ADD COLUMN IF NOT EXISTS "is_reworked" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "rework_details" text,
            ADD COLUMN IF NOT EXISTS "original_product_id" uuid,
            ADD COLUMN IF NOT EXISTS "approval_launch_notes" text,
            ADD COLUMN IF NOT EXISTS "general_comments" text,
            ADD COLUMN IF NOT EXISTS "last_updated_by" varchar(100)
        `);

        // Convert enum columns from varchar to enum types
        await queryRunner.query(`
            DO $$
            BEGIN
                -- Convert dosage_form
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'products'
                    AND column_name = 'dosage_form'
                    AND data_type = 'character varying'
                ) THEN
                    ALTER TABLE "products"
                    ALTER COLUMN "dosage_form" TYPE dosage_form_enum
                    USING CASE
                        WHEN "dosage_form" = 'Tablet' THEN 'Tablet'::dosage_form_enum
                        WHEN "dosage_form" = 'Capsule' THEN 'Capsule'::dosage_form_enum
                        WHEN "dosage_form" = 'Liquid' THEN 'Liquid'::dosage_form_enum
                        WHEN "dosage_form" = 'Cream' THEN 'Cream'::dosage_form_enum
                        WHEN "dosage_form" = 'Ointment' THEN 'Ointment'::dosage_form_enum
                        WHEN "dosage_form" = 'Gel' THEN 'Gel'::dosage_form_enum
                        WHEN "dosage_form" = 'Powder' THEN 'Powder'::dosage_form_enum
                        WHEN "dosage_form" = 'Injection' THEN 'Injection'::dosage_form_enum
                        WHEN "dosage_form" = 'Suppository' THEN 'Suppository'::dosage_form_enum
                        WHEN "dosage_form" = 'Patch' THEN 'Patch'::dosage_form_enum
                        WHEN "dosage_form" = 'Spray' THEN 'Spray'::dosage_form_enum
                        WHEN "dosage_form" = 'Drops' THEN 'Drops'::dosage_form_enum
                        WHEN "dosage_form" = 'Other' THEN 'Other'::dosage_form_enum
                        ELSE NULL
                    END;
                END IF;

                -- Convert size_unit
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'products'
                    AND column_name = 'size_unit'
                    AND data_type = 'character varying'
                ) THEN
                    ALTER TABLE "products"
                    ALTER COLUMN "size_unit" TYPE size_unit_enum
                    USING CASE
                        WHEN "size_unit" = 'ML' THEN 'ML'::size_unit_enum
                        WHEN "size_unit" = 'L' THEN 'L'::size_unit_enum
                        WHEN "size_unit" = 'MG' THEN 'MG'::size_unit_enum
                        WHEN "size_unit" = 'G' THEN 'G'::size_unit_enum
                        WHEN "size_unit" = 'KG' THEN 'KG'::size_unit_enum
                        WHEN "size_unit" = 'Units' THEN 'Units'::size_unit_enum
                        WHEN "size_unit" = 'Tablets' THEN 'Tablets'::size_unit_enum
                        WHEN "size_unit" = 'Capsules' THEN 'Capsules'::size_unit_enum
                        WHEN "size_unit" = 'Other' THEN 'Other'::size_unit_enum
                        ELSE NULL
                    END;
                END IF;

                -- Convert schedule
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'products'
                    AND column_name = 'schedule'
                    AND data_type = 'character varying'
                ) THEN
                    ALTER TABLE "products"
                    ALTER COLUMN "schedule" TYPE schedule_enum
                    USING CASE
                        WHEN "schedule" = 'Rx' THEN 'Rx'::schedule_enum
                        WHEN "schedule" = 'OTC' THEN 'OTC'::schedule_enum
                        WHEN "schedule" = 'NHP' THEN 'NHP'::schedule_enum
                        WHEN "schedule" = 'I' THEN 'I'::schedule_enum
                        WHEN "schedule" = 'II' THEN 'II'::schedule_enum
                        WHEN "schedule" = 'III' THEN 'III'::schedule_enum
                        WHEN "schedule" = 'Unscheduled' THEN 'Unscheduled'::schedule_enum
                        ELSE NULL
                    END;
                END IF;

                -- Convert discontinuation_status
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'products'
                    AND column_name = 'discontinuation_status'
                    AND data_type = 'character varying'
                ) THEN
                    ALTER TABLE "products"
                    ALTER COLUMN "discontinuation_status" DROP DEFAULT;

                    ALTER TABLE "products"
                    ALTER COLUMN "discontinuation_status" TYPE discontinuation_status_enum
                    USING CASE
                        WHEN "discontinuation_status" = 'ACTIVE' THEN 'Active'::discontinuation_status_enum
                        WHEN "discontinuation_status" = 'Active' THEN 'Active'::discontinuation_status_enum
                        WHEN "discontinuation_status" = 'Discontinued' THEN 'Discontinued'::discontinuation_status_enum
                        WHEN "discontinuation_status" = 'On Hold' THEN 'On Hold'::discontinuation_status_enum
                        WHEN "discontinuation_status" = 'Pending Approval' THEN 'Pending Approval'::discontinuation_status_enum
                        WHEN "discontinuation_status" = 'Inactive' THEN 'Inactive'::discontinuation_status_enum
                        ELSE NULL
                    END;

                    ALTER TABLE "products"
                    ALTER COLUMN "discontinuation_status" DROP NOT NULL;
                END IF;
            END $$;
        `);

        // Add foreign key constraints
        await queryRunner.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_products_mah_organization_id'
                ) THEN
                    ALTER TABLE "products"
                    ADD CONSTRAINT "FK_products_mah_organization_id"
                    FOREIGN KEY ("mah_organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL;
                END IF;

                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_products_original_product_id'
                ) THEN
                    ALTER TABLE "products"
                    ADD CONSTRAINT "FK_products_original_product_id"
                    FOREIGN KEY ("original_product_id") REFERENCES "products"("id") ON DELETE SET NULL;
                END IF;
            END $$;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key constraints
        await queryRunner.query(`
            ALTER TABLE "products" DROP CONSTRAINT IF EXISTS "FK_products_original_product_id"
        `);

        await queryRunner.query(`
            ALTER TABLE "products" DROP CONSTRAINT IF EXISTS "FK_products_mah_organization_id"
        `);

        // Remove added columns
        await queryRunner.query(`
            ALTER TABLE "products"
            DROP COLUMN IF EXISTS "dosage_strength",
            DROP COLUMN IF EXISTS "mah_organization_id",
            DROP COLUMN IF EXISTS "current_status_notes",
            DROP COLUMN IF EXISTS "discontinuation_notes",
            DROP COLUMN IF EXISTS "upc_gtin",
            DROP COLUMN IF EXISTS "batch_sizes",
            DROP COLUMN IF EXISTS "on_hold_details",
            DROP COLUMN IF EXISTS "is_reworked",
            DROP COLUMN IF EXISTS "rework_details",
            DROP COLUMN IF EXISTS "original_product_id",
            DROP COLUMN IF EXISTS "approval_launch_notes",
            DROP COLUMN IF EXISTS "general_comments",
            DROP COLUMN IF EXISTS "last_updated_by"
        `);

        // Revert enum columns back to varchar
        await queryRunner.query(`
            ALTER TABLE "products"
            ALTER COLUMN "dosage_form" TYPE varchar(100) USING "dosage_form"::varchar
        `);

        await queryRunner.query(`
            ALTER TABLE "products"
            ALTER COLUMN "size_unit" TYPE varchar(50) USING "size_unit"::varchar
        `);

        await queryRunner.query(`
            ALTER TABLE "products"
            ALTER COLUMN "schedule" TYPE varchar(50) USING "schedule"::varchar
        `);

        await queryRunner.query(`
            ALTER TABLE "products"
            ALTER COLUMN "discontinuation_status" TYPE varchar(50) USING "discontinuation_status"::varchar,
            ALTER COLUMN "discontinuation_status" SET DEFAULT 'ACTIVE',
            ALTER COLUMN "discontinuation_status" SET NOT NULL
        `);

        // Drop enum types
        await queryRunner.query(`DROP TYPE IF EXISTS discontinuation_status_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS schedule_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS size_unit_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS dosage_form_enum`);
    }
}

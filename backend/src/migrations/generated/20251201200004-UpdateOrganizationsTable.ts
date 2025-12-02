import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateOrganizationsTable20251201200004 implements MigrationInterface {
    name = 'UpdateOrganizationsTable20251201200004';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create enum types if they don't exist
        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE organization_type_enum AS ENUM (
                    'Importer',
                    'Distributor',
                    'Manufacturer',
                    'Tester',
                    'Warehouse',
                    'Packager/Labeller'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE sample_retention_annex_enum AS ENUM ('Yes', 'No', 'N/A');
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        // Add missing columns to organizations table
        await queryRunner.query(`
            ALTER TABLE "organizations"
            ADD COLUMN IF NOT EXISTS "nhp_site_licence" varchar(100),
            ADD COLUMN IF NOT EXISTS "has_nhp_site_licence" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "mdel_number" varchar(100),
            ADD COLUMN IF NOT EXISTS "has_mdel" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "dealers_licence" varchar(100),
            ADD COLUMN IF NOT EXISTS "has_dealers_licence" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "is_license_available" boolean DEFAULT true,
            ADD COLUMN IF NOT EXISTS "testing_service_api" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "testing_service_id" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "testing_service_confirmatory" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "special_lab_notes" text,
            ADD COLUMN IF NOT EXISTS "lot_release_blocked_until_confirmatory" boolean,
            ADD COLUMN IF NOT EXISTS "lot_release_comments" text,
            ADD COLUMN IF NOT EXISTS "is_mra" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "sample_retention_annex" sample_retention_annex_enum,
            ADD COLUMN IF NOT EXISTS "sample_retention_comments" varchar
        `);

        // Convert organization_type from varchar to enum (if it's still varchar)
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'organizations'
                    AND column_name = 'organization_type'
                    AND data_type = 'character varying'
                ) THEN
                    ALTER TABLE "organizations"
                    ALTER COLUMN "organization_type" TYPE organization_type_enum
                    USING CASE
                        WHEN "organization_type" = 'Importer' THEN 'Importer'::organization_type_enum
                        WHEN "organization_type" = 'Distributor' THEN 'Distributor'::organization_type_enum
                        WHEN "organization_type" = 'Manufacturer' THEN 'Manufacturer'::organization_type_enum
                        WHEN "organization_type" = 'Tester' THEN 'Tester'::organization_type_enum
                        WHEN "organization_type" = 'Warehouse' THEN 'Warehouse'::organization_type_enum
                        WHEN "organization_type" = 'Packager/Labeller' THEN 'Packager/Labeller'::organization_type_enum
                        ELSE NULL
                    END;
                END IF;
            END $$;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Remove added columns
        await queryRunner.query(`
            ALTER TABLE "organizations"
            DROP COLUMN IF EXISTS "nhp_site_licence",
            DROP COLUMN IF EXISTS "has_nhp_site_licence",
            DROP COLUMN IF EXISTS "mdel_number",
            DROP COLUMN IF EXISTS "has_mdel",
            DROP COLUMN IF EXISTS "dealers_licence",
            DROP COLUMN IF EXISTS "has_dealers_licence",
            DROP COLUMN IF EXISTS "is_license_available",
            DROP COLUMN IF EXISTS "testing_service_api",
            DROP COLUMN IF EXISTS "testing_service_id",
            DROP COLUMN IF EXISTS "testing_service_confirmatory",
            DROP COLUMN IF EXISTS "special_lab_notes",
            DROP COLUMN IF EXISTS "lot_release_blocked_until_confirmatory",
            DROP COLUMN IF EXISTS "lot_release_comments",
            DROP COLUMN IF EXISTS "is_mra",
            DROP COLUMN IF EXISTS "sample_retention_annex",
            DROP COLUMN IF EXISTS "sample_retention_comments"
        `);

        // Revert organization_type back to varchar
        await queryRunner.query(`
            ALTER TABLE "organizations"
            ALTER COLUMN "organization_type" TYPE varchar(50)
            USING "organization_type"::varchar
        `);

        // Drop enum types
        await queryRunner.query(`DROP TYPE IF EXISTS sample_retention_annex_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS organization_type_enum`);
    }
}

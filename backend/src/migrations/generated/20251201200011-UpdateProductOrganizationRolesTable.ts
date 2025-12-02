import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateProductOrganizationRolesTable20251201200011 implements MigrationInterface {
    name = 'UpdateProductOrganizationRolesTable20251201200011';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Rename role to role_type
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'product_organization_roles'
                    AND column_name = 'role'
                ) THEN
                    ALTER TABLE "product_organization_roles"
                    RENAME COLUMN "role" TO "role_type";
                END IF;
            END $$;
        `);

        // Add missing columns
        await queryRunner.query(`
            ALTER TABLE "product_organization_roles"
            ADD COLUMN IF NOT EXISTS "is_primary_for_role" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "notes" text
        `);

        // Convert role_type to enum (reuse organization_type_enum from organizations table)
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'product_organization_roles'
                    AND column_name = 'role_type'
                    AND data_type = 'character varying'
                ) THEN
                    ALTER TABLE "product_organization_roles"
                    ALTER COLUMN "role_type" TYPE organization_type_enum
                    USING CASE
                        WHEN "role_type" = 'Importer' THEN 'Importer'::organization_type_enum
                        WHEN "role_type" = 'Distributor' THEN 'Distributor'::organization_type_enum
                        WHEN "role_type" = 'Manufacturer' THEN 'Manufacturer'::organization_type_enum
                        WHEN "role_type" = 'Tester' THEN 'Tester'::organization_type_enum
                        WHEN "role_type" = 'Warehouse' THEN 'Warehouse'::organization_type_enum
                        WHEN "role_type" = 'Packager/Labeller' THEN 'Packager/Labeller'::organization_type_enum
                        WHEN "role_type" = 'IMPORTER' THEN 'Importer'::organization_type_enum
                        WHEN "role_type" = 'DISTRIBUTOR' THEN 'Distributor'::organization_type_enum
                        WHEN "role_type" = 'MANUFACTURER' THEN 'Manufacturer'::organization_type_enum
                        WHEN "role_type" = 'TESTER' THEN 'Tester'::organization_type_enum
                        WHEN "role_type" = 'WAREHOUSE' THEN 'Warehouse'::organization_type_enum
                        WHEN "role_type" = 'FABRICATOR' THEN 'Manufacturer'::organization_type_enum
                        ELSE NULL
                    END;
                END IF;
            END $$;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert role_type to varchar
        await queryRunner.query(`
            ALTER TABLE "product_organization_roles"
            ALTER COLUMN "role_type" TYPE varchar(50) USING "role_type"::varchar
        `);

        // Remove added columns
        await queryRunner.query(`
            ALTER TABLE "product_organization_roles"
            DROP COLUMN IF EXISTS "is_primary_for_role",
            DROP COLUMN IF EXISTS "notes"
        `);

        // Rename role_type back to role
        await queryRunner.query(`
            ALTER TABLE "product_organization_roles"
            RENAME COLUMN "role_type" TO "role"
        `);
    }
}

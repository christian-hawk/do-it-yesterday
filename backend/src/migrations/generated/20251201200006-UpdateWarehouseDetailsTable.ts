import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateWarehouseDetailsTable20251201200006 implements MigrationInterface {
    name = 'UpdateWarehouseDetailsTable20251201200006';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Rename warehouse_id to client_information_record_id
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'warehouse_details'
                    AND column_name = 'warehouse_id'
                ) THEN
                    ALTER TABLE "warehouse_details"
                    RENAME COLUMN "warehouse_id" TO "client_information_record_id";
                END IF;
            END $$;
        `);

        // Drop old columns that don't exist in entity
        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            DROP COLUMN IF EXISTS "contact_person",
            DROP COLUMN IF EXISTS "contact_email",
            DROP COLUMN IF EXISTS "contact_phone",
            DROP COLUMN IF EXISTS "operating_hours",
            DROP COLUMN IF EXISTS "storage_capacity",
            DROP COLUMN IF EXISTS "special_requirements"
        `);

        // Add all missing columns from entity
        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            ADD COLUMN IF NOT EXISTS "organization_id" uuid,
            ADD COLUMN IF NOT EXISTS "warehouse_name" varchar(255),
            ADD COLUMN IF NOT EXISTS "storage_type" varchar(50),
            ADD COLUMN IF NOT EXISTS "warehouse_address" varchar(500),
            ADD COLUMN IF NOT EXISTS "warehouse_website" varchar(255),
            ADD COLUMN IF NOT EXISTS "warehouse_contact_id" uuid,
            ADD COLUMN IF NOT EXISTS "client_importer_del_annex" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "has_own_qms" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "uses_qnc_qms" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "temp_monitoring_vendor" varchar(255),
            ADD COLUMN IF NOT EXISTS "temp_monitoring_report_frequency" varchar(50),
            ADD COLUMN IF NOT EXISTS "temp_monitoring_automated_alerts" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "temp_monitoring_client_downloads" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "temp_monitoring_self_inspection" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "sanitation_performed_by" varchar(100),
            ADD COLUMN IF NOT EXISTS "sanitation_self_inspection_freq" varchar(50),
            ADD COLUMN IF NOT EXISTS "pest_control_vendor" varchar(255),
            ADD COLUMN IF NOT EXISTS "pest_control_self_inspection_freq" varchar(50),
            ADD COLUMN IF NOT EXISTS "temperature_controlled" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "temperature_range" varchar(50),
            ADD COLUMN IF NOT EXISTS "gmp_certified" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "gmp_certification_number" varchar(100),
            ADD COLUMN IF NOT EXISTS "gdp_certified" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "gdp_certification_number" varchar(100),
            ADD COLUMN IF NOT EXISTS "special_handling_requirements" text,
            ADD COLUMN IF NOT EXISTS "notes" text
        `);

        // Add foreign key constraints
        await queryRunner.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_warehouse_details_client_information_record_id'
                ) THEN
                    ALTER TABLE "warehouse_details"
                    ADD CONSTRAINT "FK_warehouse_details_client_information_record_id"
                    FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE;
                END IF;

                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_warehouse_details_organization_id'
                ) THEN
                    ALTER TABLE "warehouse_details"
                    ADD CONSTRAINT "FK_warehouse_details_organization_id"
                    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL;
                END IF;

                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_warehouse_details_warehouse_contact_id'
                ) THEN
                    ALTER TABLE "warehouse_details"
                    ADD CONSTRAINT "FK_warehouse_details_warehouse_contact_id"
                    FOREIGN KEY ("warehouse_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL;
                END IF;
            END $$;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key constraints
        await queryRunner.query(`
            ALTER TABLE "warehouse_details" DROP CONSTRAINT IF EXISTS "FK_warehouse_details_warehouse_contact_id"
        `);

        await queryRunner.query(`
            ALTER TABLE "warehouse_details" DROP CONSTRAINT IF EXISTS "FK_warehouse_details_organization_id"
        `);

        await queryRunner.query(`
            ALTER TABLE "warehouse_details" DROP CONSTRAINT IF EXISTS "FK_warehouse_details_client_information_record_id"
        `);

        // Remove new columns
        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            DROP COLUMN IF EXISTS "organization_id",
            DROP COLUMN IF EXISTS "warehouse_name",
            DROP COLUMN IF EXISTS "storage_type",
            DROP COLUMN IF EXISTS "warehouse_address",
            DROP COLUMN IF EXISTS "warehouse_website",
            DROP COLUMN IF EXISTS "warehouse_contact_id",
            DROP COLUMN IF EXISTS "client_importer_del_annex",
            DROP COLUMN IF EXISTS "has_own_qms",
            DROP COLUMN IF EXISTS "uses_qnc_qms",
            DROP COLUMN IF EXISTS "temp_monitoring_vendor",
            DROP COLUMN IF EXISTS "temp_monitoring_report_frequency",
            DROP COLUMN IF EXISTS "temp_monitoring_automated_alerts",
            DROP COLUMN IF EXISTS "temp_monitoring_client_downloads",
            DROP COLUMN IF EXISTS "temp_monitoring_self_inspection",
            DROP COLUMN IF EXISTS "sanitation_performed_by",
            DROP COLUMN IF EXISTS "sanitation_self_inspection_freq",
            DROP COLUMN IF EXISTS "pest_control_vendor",
            DROP COLUMN IF EXISTS "pest_control_self_inspection_freq",
            DROP COLUMN IF EXISTS "temperature_controlled",
            DROP COLUMN IF EXISTS "temperature_range",
            DROP COLUMN IF EXISTS "gmp_certified",
            DROP COLUMN IF EXISTS "gmp_certification_number",
            DROP COLUMN IF EXISTS "gdp_certified",
            DROP COLUMN IF EXISTS "gdp_certification_number",
            DROP COLUMN IF EXISTS "special_handling_requirements",
            DROP COLUMN IF EXISTS "notes"
        `);

        // Add back old columns
        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            ADD COLUMN "contact_person" varchar(255),
            ADD COLUMN "contact_email" varchar(255),
            ADD COLUMN "contact_phone" varchar(50),
            ADD COLUMN "operating_hours" text,
            ADD COLUMN "storage_capacity" varchar(255),
            ADD COLUMN "special_requirements" text
        `);

        // Rename client_information_record_id back to warehouse_id
        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            RENAME COLUMN "client_information_record_id" TO "warehouse_id"
        `);
    }
}

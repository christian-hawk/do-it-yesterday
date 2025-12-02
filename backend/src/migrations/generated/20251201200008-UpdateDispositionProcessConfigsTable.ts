import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateDispositionProcessConfigsTable20251201200008 implements MigrationInterface {
    name = 'UpdateDispositionProcessConfigsTable20251201200008';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Rename cir_id to client_information_record_id
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'disposition_process_configs'
                    AND column_name = 'cir_id'
                ) THEN
                    ALTER TABLE "disposition_process_configs"
                    RENAME COLUMN "cir_id" TO "client_information_record_id";
                END IF;
            END $$;
        `);

        // Add all missing columns from entity
        await queryRunner.query(`
            ALTER TABLE "disposition_process_configs"
            ADD COLUMN IF NOT EXISTS "product_id" uuid,
            ADD COLUMN IF NOT EXISTS "qa_doc_package_provider_contact_id" uuid,
            ADD COLUMN IF NOT EXISTS "receiving_docs_provider_contact_id" uuid,
            ADD COLUMN IF NOT EXISTS "temp_data_logger_contact_id" uuid,
            ADD COLUMN IF NOT EXISTS "sampling_required" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "sampling_notes" text,
            ADD COLUMN IF NOT EXISTS "packaging_inspection_by_qnc" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "packaging_inspection_by_qnc_comments" text,
            ADD COLUMN IF NOT EXISTS "test_sample_requires_datalogger" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "test_sample_requires_datalogger_comments" text,
            ADD COLUMN IF NOT EXISTS "sample_request_email_to" varchar(255),
            ADD COLUMN IF NOT EXISTS "sample_request_email_cc" varchar(500),
            ADD COLUMN IF NOT EXISTS "release_notification_format" varchar(255),
            ADD COLUMN IF NOT EXISTS "approval_email_to" varchar(255),
            ADD COLUMN IF NOT EXISTS "approval_email_cc" varchar(500),
            ADD COLUMN IF NOT EXISTS "assessment_notes" text,
            ADD COLUMN IF NOT EXISTS "notes" text
        `);

        // Add foreign key constraints
        await queryRunner.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_disposition_process_configs_cir_id'
                ) THEN
                    ALTER TABLE "disposition_process_configs"
                    ADD CONSTRAINT "FK_disposition_process_configs_cir_id"
                    FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE;
                END IF;

                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_disposition_process_configs_product_id'
                ) THEN
                    ALTER TABLE "disposition_process_configs"
                    ADD CONSTRAINT "FK_disposition_process_configs_product_id"
                    FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL;
                END IF;

                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_disposition_process_configs_qa_doc_contact_id'
                ) THEN
                    ALTER TABLE "disposition_process_configs"
                    ADD CONSTRAINT "FK_disposition_process_configs_qa_doc_contact_id"
                    FOREIGN KEY ("qa_doc_package_provider_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL;
                END IF;

                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_disposition_process_configs_receiving_docs_contact_id'
                ) THEN
                    ALTER TABLE "disposition_process_configs"
                    ADD CONSTRAINT "FK_disposition_process_configs_receiving_docs_contact_id"
                    FOREIGN KEY ("receiving_docs_provider_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL;
                END IF;

                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_disposition_process_configs_temp_logger_contact_id'
                ) THEN
                    ALTER TABLE "disposition_process_configs"
                    ADD CONSTRAINT "FK_disposition_process_configs_temp_logger_contact_id"
                    FOREIGN KEY ("temp_data_logger_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL;
                END IF;
            END $$;
        `);

        // Note: We're keeping process_name, process_type, is_active, and config_data
        // for backward compatibility. They can be dropped manually later if not needed.
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key constraints
        await queryRunner.query(`
            ALTER TABLE "disposition_process_configs"
            DROP CONSTRAINT IF EXISTS "FK_disposition_process_configs_temp_logger_contact_id"
        `);

        await queryRunner.query(`
            ALTER TABLE "disposition_process_configs"
            DROP CONSTRAINT IF EXISTS "FK_disposition_process_configs_receiving_docs_contact_id"
        `);

        await queryRunner.query(`
            ALTER TABLE "disposition_process_configs"
            DROP CONSTRAINT IF EXISTS "FK_disposition_process_configs_qa_doc_contact_id"
        `);

        await queryRunner.query(`
            ALTER TABLE "disposition_process_configs"
            DROP CONSTRAINT IF EXISTS "FK_disposition_process_configs_product_id"
        `);

        await queryRunner.query(`
            ALTER TABLE "disposition_process_configs"
            DROP CONSTRAINT IF EXISTS "FK_disposition_process_configs_cir_id"
        `);

        // Remove added columns
        await queryRunner.query(`
            ALTER TABLE "disposition_process_configs"
            DROP COLUMN IF EXISTS "product_id",
            DROP COLUMN IF EXISTS "qa_doc_package_provider_contact_id",
            DROP COLUMN IF EXISTS "receiving_docs_provider_contact_id",
            DROP COLUMN IF EXISTS "temp_data_logger_contact_id",
            DROP COLUMN IF EXISTS "sampling_required",
            DROP COLUMN IF EXISTS "sampling_notes",
            DROP COLUMN IF EXISTS "packaging_inspection_by_qnc",
            DROP COLUMN IF EXISTS "packaging_inspection_by_qnc_comments",
            DROP COLUMN IF EXISTS "test_sample_requires_datalogger",
            DROP COLUMN IF EXISTS "test_sample_requires_datalogger_comments",
            DROP COLUMN IF EXISTS "sample_request_email_to",
            DROP COLUMN IF EXISTS "sample_request_email_cc",
            DROP COLUMN IF EXISTS "release_notification_format",
            DROP COLUMN IF EXISTS "approval_email_to",
            DROP COLUMN IF EXISTS "approval_email_cc",
            DROP COLUMN IF EXISTS "assessment_notes",
            DROP COLUMN IF EXISTS "notes"
        `);

        // Rename client_information_record_id back to cir_id
        await queryRunner.query(`
            ALTER TABLE "disposition_process_configs"
            RENAME COLUMN "client_information_record_id" TO "cir_id"
        `);
    }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateClientInformationRecordsTable20251201200003 implements MigrationInterface {
    name = 'UpdateClientInformationRecordsTable20251201200003';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Drop old columns that are no longer used
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            DROP COLUMN IF EXISTS "product_id",
            DROP COLUMN IF EXISTS "organization_id",
            DROP COLUMN IF EXISTS "status",
            DROP COLUMN IF EXISTS "submission_date",
            DROP COLUMN IF EXISTS "approval_date",
            DROP COLUMN IF EXISTS "expiry_date",
            DROP COLUMN IF EXISTS "notes"
        `);

        // Add new columns required by the entity
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            ADD COLUMN IF NOT EXISTS "document_number" varchar(50) NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS "client_address" text,
            ADD COLUMN IF NOT EXISTS "client_website" varchar(255),
            ADD COLUMN IF NOT EXISTS "as_of_date" date NOT NULL DEFAULT CURRENT_DATE,
            ADD COLUMN IF NOT EXISTS "services_provided_by_qc" varchar(50),
            ADD COLUMN IF NOT EXISTS "general_overview_notes" text,
            ADD COLUMN IF NOT EXISTS "document_control_to_client" varchar(50),
            ADD COLUMN IF NOT EXISTS "sop_training_delivery_electronically" boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS "sop_training_delivery_onsite" boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS "sop_training_arranged_by" varchar(255),
            ADD COLUMN IF NOT EXISTS "document_control_to_client_contact_id" uuid
        `);

        // Remove the default from document_number after adding it
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            ALTER COLUMN "document_number" DROP DEFAULT
        `);

        // Remove the default from as_of_date after adding it
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            ALTER COLUMN "as_of_date" DROP DEFAULT
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Remove new columns
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            DROP COLUMN IF EXISTS "document_number",
            DROP COLUMN IF EXISTS "client_address",
            DROP COLUMN IF EXISTS "client_website",
            DROP COLUMN IF EXISTS "as_of_date",
            DROP COLUMN IF EXISTS "services_provided_by_qc",
            DROP COLUMN IF EXISTS "general_overview_notes",
            DROP COLUMN IF EXISTS "document_control_to_client",
            DROP COLUMN IF EXISTS "sop_training_delivery_electronically",
            DROP COLUMN IF EXISTS "sop_training_delivery_onsite",
            DROP COLUMN IF EXISTS "sop_training_arranged_by",
            DROP COLUMN IF EXISTS "document_control_to_client_contact_id"
        `);

        // Add back old columns
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            ADD COLUMN "product_id" uuid,
            ADD COLUMN "organization_id" uuid,
            ADD COLUMN "status" varchar(50) NOT NULL DEFAULT 'DRAFT',
            ADD COLUMN "submission_date" date,
            ADD COLUMN "approval_date" date,
            ADD COLUMN "expiry_date" date,
            ADD COLUMN "notes" text
        `);
    }
}

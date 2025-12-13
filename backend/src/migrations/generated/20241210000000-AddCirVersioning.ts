import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCirVersioning20241210000000 implements MigrationInterface {
    name = 'AddCirVersioning20241210000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add version fields to client_information_records table
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            ADD COLUMN "version_major" integer NOT NULL DEFAULT 1,
            ADD COLUMN "version_minor" integer NOT NULL DEFAULT 0,
            ADD COLUMN "version_string" varchar(20) GENERATED ALWAYS AS (version_major || '.' || version_minor) STORED,
            ADD COLUMN "previous_version_id" uuid NULL,
            ADD COLUMN "version_created_at" timestamp NOT NULL DEFAULT NOW(),
            ADD COLUMN "version_created_by" uuid NULL
        `);

        // Add foreign key for previous version
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            ADD CONSTRAINT "FK_cir_previous_version"
            FOREIGN KEY ("previous_version_id")
            REFERENCES "client_information_records"("id")
            ON DELETE SET NULL
        `);

        // Add foreign key for version creator
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            ADD CONSTRAINT "FK_cir_version_created_by"
            FOREIGN KEY ("version_created_by")
            REFERENCES "users"("id")
            ON DELETE SET NULL
        `);

        // Create index for version queries
        await queryRunner.query(`
            CREATE INDEX "IDX_cir_document_number_version" 
            ON "client_information_records"("document_number", "version_major", "version_minor")
            WHERE "deleted_at" IS NULL
        `);


        // Create cir_version_changes table for audit logging
        await queryRunner.query(`
            CREATE TABLE "cir_version_changes" (
                "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                "client_information_record_id" uuid NOT NULL,
                "version_major" integer NOT NULL,
                "version_minor" integer NOT NULL,
                "change_type" varchar(50) NOT NULL,
                "field_name" varchar(255) NOT NULL,
                "field_label" varchar(255) NULL,
                "old_value" text NULL,
                "new_value" text NULL,
                "change_category" varchar(50) NULL,
                "created_at" timestamp NOT NULL DEFAULT NOW(),
                "created_by" uuid NULL,
                CONSTRAINT "FK_cir_version_changes_cir"
                    FOREIGN KEY ("client_information_record_id")
                    REFERENCES "client_information_records"("id")
                    ON DELETE CASCADE,
                CONSTRAINT "FK_cir_version_changes_user"
                    FOREIGN KEY ("created_by")
                    REFERENCES "users"("id")
                    ON DELETE SET NULL
            )
        `);

        // Create indexes for version changes
        await queryRunner.query(`
            CREATE INDEX "IDX_cir_version_changes_cir_id" 
            ON "cir_version_changes"("client_information_record_id")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_cir_version_changes_version" 
            ON "cir_version_changes"("client_information_record_id", "version_major", "version_minor")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_cir_version_changes_category" 
            ON "cir_version_changes"("change_category")
        `);

        // Add comment to explain the versioning system
        await queryRunner.query(`
            COMMENT ON COLUMN "client_information_records"."version_major" IS 'Major version number (incremented on user confirmation)';
            COMMENT ON COLUMN "client_information_records"."version_minor" IS 'Minor version number (incremented automatically)';
            COMMENT ON COLUMN "client_information_records"."version_string" IS 'Computed version string (e.g., 1.0, 2.1)';
            COMMENT ON COLUMN "client_information_records"."previous_version_id" IS 'Reference to the previous version of this CIR';
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_cir_version_changes_category"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_cir_version_changes_version"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_cir_version_changes_cir_id"`);

        // Drop cir_version_changes table
        await queryRunner.query(`DROP TABLE IF EXISTS "cir_version_changes"`);

        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_cir_document_number_version"`);

        // Drop foreign keys
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            DROP CONSTRAINT IF EXISTS "FK_cir_version_created_by"
        `);

        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            DROP CONSTRAINT IF EXISTS "FK_cir_previous_version"
        `);

        // Drop version columns
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            DROP COLUMN IF EXISTS "version_created_by",
            DROP COLUMN IF EXISTS "version_created_at",
            DROP COLUMN IF EXISTS "previous_version_id",
            DROP COLUMN IF EXISTS "version_string",
            DROP COLUMN IF EXISTS "version_minor",
            DROP COLUMN IF EXISTS "version_major"
        `);
    }
}

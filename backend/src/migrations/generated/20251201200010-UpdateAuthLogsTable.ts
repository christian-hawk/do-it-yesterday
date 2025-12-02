import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateAuthLogsTable20251201200010 implements MigrationInterface {
    name = 'UpdateAuthLogsTable20251201200010';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create enum type for auth log types
        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE auth_log_type_enum AS ENUM (
                    'INVALID_PASSWORD',
                    'INVALID_MFA_CODE',
                    'INVALID_DEVICE_VERIFICATION',
                    'PASSWORD_MIGRATION_FAILED'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        // Add user_agent_id column
        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            ADD COLUMN IF NOT EXISTS "user_agent_id" uuid
        `);

        // Add fingerprint column
        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            ADD COLUMN IF NOT EXISTS "fingerprint" varchar(255)
        `);

        // Rename action to type
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'auth_logs'
                    AND column_name = 'action'
                ) THEN
                    ALTER TABLE "auth_logs"
                    RENAME COLUMN "action" TO "type";
                END IF;
            END $$;
        `);

        // Add details column
        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            ADD COLUMN IF NOT EXISTS "details" json
        `);

        // Migrate failure_reason to details
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'auth_logs'
                    AND column_name = 'failure_reason'
                ) THEN
                    UPDATE "auth_logs"
                    SET "details" = json_build_object('failure_reason', "failure_reason")
                    WHERE "failure_reason" IS NOT NULL;
                END IF;
            END $$;
        `);

        // Add deleted_at column
        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            ADD COLUMN IF NOT EXISTS "deleted_at" timestamp
        `);

        // Convert type to enum (this is complex because we need to map old values)
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'auth_logs'
                    AND column_name = 'type'
                    AND data_type = 'character varying'
                ) THEN
                    -- First update any existing values to valid enum values
                    UPDATE "auth_logs"
                    SET "type" = CASE
                        WHEN LOWER("type") LIKE '%password%' THEN 'INVALID_PASSWORD'
                        WHEN LOWER("type") LIKE '%mfa%' OR LOWER("type") LIKE '%2fa%' THEN 'INVALID_MFA_CODE'
                        WHEN LOWER("type") LIKE '%device%' THEN 'INVALID_DEVICE_VERIFICATION'
                        ELSE 'INVALID_PASSWORD'
                    END;

                    -- Now convert to enum
                    ALTER TABLE "auth_logs"
                    ALTER COLUMN "type" TYPE auth_log_type_enum
                    USING "type"::auth_log_type_enum;
                END IF;
            END $$;
        `);

        // Drop old columns
        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            DROP COLUMN IF EXISTS "user_agent",
            DROP COLUMN IF EXISTS "success",
            DROP COLUMN IF EXISTS "failure_reason"
        `);

        // Add foreign key for user_agent_id
        await queryRunner.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_auth_logs_user_agent_id'
                ) THEN
                    ALTER TABLE "auth_logs"
                    ADD CONSTRAINT "FK_auth_logs_user_agent_id"
                    FOREIGN KEY ("user_agent_id") REFERENCES "user_agents"("id") ON DELETE SET NULL;
                END IF;
            END $$;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key
        await queryRunner.query(`
            ALTER TABLE "auth_logs" DROP CONSTRAINT IF EXISTS "FK_auth_logs_user_agent_id"
        `);

        // Add back removed columns
        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            ADD COLUMN "user_agent" text,
            ADD COLUMN "success" boolean DEFAULT false,
            ADD COLUMN "failure_reason" varchar(255)
        `);

        // Revert type to varchar
        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            ALTER COLUMN "type" TYPE varchar(100) USING "type"::varchar
        `);

        // Migrate details back to failure_reason
        await queryRunner.query(`
            UPDATE "auth_logs"
            SET "failure_reason" = "details"->>'failure_reason'
            WHERE "details" IS NOT NULL
        `);

        // Remove added columns
        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            DROP COLUMN IF EXISTS "deleted_at"
        `);

        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            DROP COLUMN IF EXISTS "details"
        `);

        // Rename type back to action
        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            RENAME COLUMN "type" TO "action"
        `);

        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            DROP COLUMN IF EXISTS "fingerprint"
        `);

        await queryRunner.query(`
            ALTER TABLE "auth_logs"
            DROP COLUMN IF EXISTS "user_agent_id"
        `);

        // Drop enum type
        await queryRunner.query(`DROP TYPE IF EXISTS auth_log_type_enum`);
    }
}

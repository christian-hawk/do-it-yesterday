import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateMfaMethodsTable20251201200009 implements MigrationInterface {
    name = 'UpdateMfaMethodsTable20251201200009';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create enum types if they don't exist
        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE mfa_type_enum AS ENUM ('TOTP', 'SMS', 'EMAIL');
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE mfa_status_enum AS ENUM ('PENDING', 'ACTIVE', 'INACTIVE');
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        // Rename method_type to type
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'mfa_methods'
                    AND column_name = 'method_type'
                ) THEN
                    ALTER TABLE "mfa_methods"
                    RENAME COLUMN "method_type" TO "type";
                END IF;
            END $$;
        `);

        // Rename is_primary to is_default
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'mfa_methods'
                    AND column_name = 'is_primary'
                ) THEN
                    ALTER TABLE "mfa_methods"
                    RENAME COLUMN "is_primary" TO "is_default";
                END IF;
            END $$;
        `);

        // Rename last_used_at to last_verified_at
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'mfa_methods'
                    AND column_name = 'last_used_at'
                ) THEN
                    ALTER TABLE "mfa_methods"
                    RENAME COLUMN "last_used_at" TO "last_verified_at";
                END IF;
            END $$;
        `);

        // Add identifier column (will be populated from phone_number or email)
        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            ADD COLUMN IF NOT EXISTS "identifier" varchar(255)
        `);

        // Migrate data: use phone_number or email as identifier
        await queryRunner.query(`
            UPDATE "mfa_methods"
            SET "identifier" = COALESCE("phone_number", "email", '')
            WHERE "identifier" IS NULL
        `);

        // Make identifier NOT NULL after migration
        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            ALTER COLUMN "identifier" SET NOT NULL
        `);

        // Add status column
        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            ADD COLUMN IF NOT EXISTS "status" mfa_status_enum DEFAULT 'PENDING'
        `);

        // Migrate is_enabled to status
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'mfa_methods'
                    AND column_name = 'is_enabled'
                ) THEN
                    UPDATE "mfa_methods"
                    SET "status" = CASE
                        WHEN "is_enabled" THEN 'ACTIVE'::mfa_status_enum
                        ELSE 'INACTIVE'::mfa_status_enum
                    END;
                END IF;
            END $$;
        `);

        // Add missing columns
        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            ADD COLUMN IF NOT EXISTS "failed_attempts" integer DEFAULT 0,
            ADD COLUMN IF NOT EXISTS "locked_until" timestamp,
            ADD COLUMN IF NOT EXISTS "otp_generated_at" timestamp
        `);

        // Convert type to enum
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'mfa_methods'
                    AND column_name = 'type'
                    AND data_type = 'character varying'
                ) THEN
                    ALTER TABLE "mfa_methods"
                    ALTER COLUMN "type" TYPE mfa_type_enum
                    USING CASE
                        WHEN "type" = 'TOTP' THEN 'TOTP'::mfa_type_enum
                        WHEN "type" = 'SMS' THEN 'SMS'::mfa_type_enum
                        WHEN "type" = 'EMAIL' THEN 'EMAIL'::mfa_type_enum
                        ELSE 'TOTP'::mfa_type_enum
                    END;
                END IF;
            END $$;
        `);

        // Drop old columns
        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            DROP COLUMN IF EXISTS "backup_codes",
            DROP COLUMN IF EXISTS "is_enabled",
            DROP COLUMN IF EXISTS "phone_number",
            DROP COLUMN IF EXISTS "email"
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Add back removed columns
        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            ADD COLUMN "backup_codes" text,
            ADD COLUMN "is_enabled" boolean DEFAULT false,
            ADD COLUMN "phone_number" varchar(20),
            ADD COLUMN "email" varchar(255)
        `);

        // Revert type to varchar
        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            ALTER COLUMN "type" TYPE varchar(50) USING "type"::varchar
        `);

        // Remove added columns
        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            DROP COLUMN IF EXISTS "failed_attempts",
            DROP COLUMN IF EXISTS "locked_until",
            DROP COLUMN IF EXISTS "otp_generated_at"
        `);

        // Migrate status back to is_enabled
        await queryRunner.query(`
            UPDATE "mfa_methods"
            SET "is_enabled" = CASE
                WHEN "status" = 'ACTIVE' THEN true
                ELSE false
            END
        `);

        // Drop status column
        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            DROP COLUMN IF EXISTS "status"
        `);

        // Drop identifier column
        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            DROP COLUMN IF EXISTS "identifier"
        `);

        // Rename columns back
        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            RENAME COLUMN "last_verified_at" TO "last_used_at"
        `);

        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            RENAME COLUMN "is_default" TO "is_primary"
        `);

        await queryRunner.query(`
            ALTER TABLE "mfa_methods"
            RENAME COLUMN "type" TO "method_type"
        `);

        // Drop enum types
        await queryRunner.query(`DROP TYPE IF EXISTS mfa_status_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS mfa_type_enum`);
    }
}

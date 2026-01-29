import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMfaStatusColumnIfMissing20260129120000 implements MigrationInterface {
    name = 'AddMfaStatusColumnIfMissing20260129120000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Check if column exists
        const columnExists = await queryRunner.query(`
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'mfa_methods' AND column_name = 'status'
        `);

        if (columnExists.length === 0) {
            // Create enum type if not exists
            await queryRunner.query(`
                DO $$ BEGIN
                    CREATE TYPE mfa_method_status_enum AS ENUM ('PENDING', 'ACTIVE', 'DISABLED');
                EXCEPTION
                    WHEN duplicate_object THEN null;
                END $$;
            `);

            // Add status column
            await queryRunner.query(`
                ALTER TABLE "mfa_methods"
                ADD COLUMN "status" mfa_method_status_enum DEFAULT 'PENDING'
            `);

            // Set existing verified methods to ACTIVE
            await queryRunner.query(`
                UPDATE "mfa_methods"
                SET "status" = 'ACTIVE'
                WHERE "last_verified_at" IS NOT NULL
            `);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Check if column exists before dropping
        const columnExists = await queryRunner.query(`
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'mfa_methods' AND column_name = 'status'
        `);

        if (columnExists.length > 0) {
            await queryRunner.query(`ALTER TABLE "mfa_methods" DROP COLUMN "status"`);
        }
    }
}

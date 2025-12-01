import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdatePasswordHistoryColumns20251201200002 implements MigrationInterface {
    name = 'UpdatePasswordHistoryColumns20251201200002';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Rename password_hash to hashed_password
        await queryRunner.query(`
            ALTER TABLE "password_history"
            RENAME COLUMN "password_hash" TO "hashed_password"
        `);

        // Add deleted_at column for soft delete support
        await queryRunner.query(`
            ALTER TABLE "password_history"
            ADD COLUMN "deleted_at" TIMESTAMP
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert: Remove deleted_at column
        await queryRunner.query(`
            ALTER TABLE "password_history"
            DROP COLUMN IF EXISTS "deleted_at"
        `);

        // Revert: Rename hashed_password back to password_hash
        await queryRunner.query(`
            ALTER TABLE "password_history"
            RENAME COLUMN "hashed_password" TO "password_hash"
        `);
    }
}

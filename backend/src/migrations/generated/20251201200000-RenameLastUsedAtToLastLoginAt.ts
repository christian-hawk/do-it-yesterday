import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameLastUsedAtToLastLoginAt20251201200000 implements MigrationInterface {
    name = 'RenameLastUsedAtToLastLoginAt20251201200000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Rename last_used_at to last_login_at in auth_devices table
        await queryRunner.query(`
            ALTER TABLE "auth_devices"
            RENAME COLUMN "last_used_at" TO "last_login_at"
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert: Rename last_login_at back to last_used_at
        await queryRunner.query(`
            ALTER TABLE "auth_devices"
            RENAME COLUMN "last_login_at" TO "last_used_at"
        `);
    }
}

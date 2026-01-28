import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Add first_name and last_name columns to users table
 */
export class AddNameFieldsToUsers20260128000001 implements MigrationInterface {
    name = 'AddNameFieldsToUsers20260128000001';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add first_name column
        await queryRunner.query(`
            ALTER TABLE "users"
            ADD COLUMN IF NOT EXISTS "first_name" varchar(100) NULL
        `);

        // Add last_name column
        await queryRunner.query(`
            ALTER TABLE "users"
            ADD COLUMN IF NOT EXISTS "last_name" varchar(100) NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop last_name column
        await queryRunner.query(`
            ALTER TABLE "users"
            DROP COLUMN IF EXISTS "last_name"
        `);

        // Drop first_name column
        await queryRunner.query(`
            ALTER TABLE "users"
            DROP COLUMN IF EXISTS "first_name"
        `);
    }
}

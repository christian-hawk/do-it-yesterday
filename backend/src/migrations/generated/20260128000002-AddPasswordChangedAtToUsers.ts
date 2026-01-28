import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPasswordChangedAtToUsers20260128000002 implements MigrationInterface {
    name = 'AddPasswordChangedAtToUsers20260128000002';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "users"
            ADD COLUMN "password_changed_at" TIMESTAMP NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "users"
            DROP COLUMN "password_changed_at"
        `);
    }
}

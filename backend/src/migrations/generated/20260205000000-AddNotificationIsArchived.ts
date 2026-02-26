import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNotificationIsArchived20260205000000 implements MigrationInterface {
    name = 'AddNotificationIsArchived20260205000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE notifications
            ADD COLUMN is_archived BOOLEAN NOT NULL DEFAULT false
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_notifications_user_id_is_archived"
            ON notifications ("user_id", "is_archived")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP INDEX IF EXISTS "IDX_notifications_user_id_is_archived"
        `);

        await queryRunner.query(`
            ALTER TABLE notifications
            DROP COLUMN is_archived
        `);
    }
}

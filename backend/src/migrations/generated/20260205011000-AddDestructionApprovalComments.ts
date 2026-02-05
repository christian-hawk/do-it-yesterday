import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDestructionApprovalComments20260205011000 implements MigrationInterface {
    name = 'AddDestructionApprovalComments20260205011000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "destruction_process_configs"
            ADD COLUMN IF NOT EXISTS "approved_by_qnc_only_comments" text;
        `);

        await queryRunner.query(`
            ALTER TABLE "destruction_process_configs"
            ADD COLUMN IF NOT EXISTS "approved_by_qnc_and_client_comments" text;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "destruction_process_configs"
            DROP COLUMN IF EXISTS "approved_by_qnc_and_client_comments";
        `);

        await queryRunner.query(`
            ALTER TABLE "destruction_process_configs"
            DROP COLUMN IF EXISTS "approved_by_qnc_only_comments";
        `);
    }
}

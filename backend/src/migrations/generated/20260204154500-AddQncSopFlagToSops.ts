import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddQncSopFlagToSops20260204154500 implements MigrationInterface {
    name = 'AddQncSopFlagToSops20260204154500';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "sops"
            ADD COLUMN IF NOT EXISTS "qnc_sop" boolean NOT NULL DEFAULT false;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "sops"
            DROP COLUMN IF EXISTS "qnc_sop";
        `);
    }
}

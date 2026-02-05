import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGroupToHcLotReleaseConfigs20260204190000 implements MigrationInterface {
    name = 'AddGroupToHcLotReleaseConfigs20260204190000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "hc_lot_release_configs"
            ADD COLUMN IF NOT EXISTS "group" varchar(255) NULL;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "hc_lot_release_configs"
            DROP COLUMN IF EXISTS "group";
        `);
    }
}

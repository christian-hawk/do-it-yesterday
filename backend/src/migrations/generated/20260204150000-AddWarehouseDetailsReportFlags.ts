import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWarehouseDetailsReportFlags20260204150000 implements MigrationInterface {
    name = 'AddWarehouseDetailsReportFlags20260204150000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            ADD COLUMN IF NOT EXISTS "sanitation_self_inspection" boolean NOT NULL DEFAULT false;
        `);

        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            ADD COLUMN IF NOT EXISTS "sanitation_client_downloads" boolean NOT NULL DEFAULT false;
        `);

        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            ADD COLUMN IF NOT EXISTS "pest_control_self_inspection" boolean NOT NULL DEFAULT false;
        `);

        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            ADD COLUMN IF NOT EXISTS "pest_control_client_downloads" boolean NOT NULL DEFAULT false;
        `);

        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            ADD COLUMN IF NOT EXISTS "pest_control_automated_alerts" boolean NOT NULL DEFAULT false;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            DROP COLUMN IF EXISTS "pest_control_automated_alerts";
        `);

        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            DROP COLUMN IF EXISTS "pest_control_client_downloads";
        `);

        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            DROP COLUMN IF EXISTS "pest_control_self_inspection";
        `);

        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            DROP COLUMN IF EXISTS "sanitation_client_downloads";
        `);

        await queryRunner.query(`
            ALTER TABLE "warehouse_details"
            DROP COLUMN IF EXISTS "sanitation_self_inspection";
        `);
    }
}

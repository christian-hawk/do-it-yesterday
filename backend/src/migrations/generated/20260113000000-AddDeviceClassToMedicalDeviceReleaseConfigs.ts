import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDeviceClassToMedicalDeviceReleaseConfigs20260113000000 implements MigrationInterface {
    name = 'AddDeviceClassToMedicalDeviceReleaseConfigs20260113000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "medical_device_release_configs"
            ADD COLUMN IF NOT EXISTS "device_class" varchar(50);
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "medical_device_release_configs"
            DROP COLUMN IF EXISTS "device_class";
        `);
    }
}

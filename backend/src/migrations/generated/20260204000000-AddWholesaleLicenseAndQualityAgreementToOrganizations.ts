import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWholesaleLicenseAndQualityAgreementToOrganizations20260204000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE organizations
            ADD COLUMN IF NOT EXISTS quality_agreement VARCHAR(255)
        `);

        await queryRunner.query(`
            ALTER TABLE organizations
            ADD COLUMN IF NOT EXISTS is_wholesale_license_confirmed BOOLEAN
        `);

        await queryRunner.query(`
            ALTER TABLE organizations
            ADD COLUMN IF NOT EXISTS wholesale_license_method VARCHAR(256)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE organizations
            DROP COLUMN IF EXISTS wholesale_license_method
        `);

        await queryRunner.query(`
            ALTER TABLE organizations
            DROP COLUMN IF EXISTS is_wholesale_license_confirmed
        `);

        await queryRunner.query(`
            ALTER TABLE organizations
            DROP COLUMN IF EXISTS quality_agreement
        `);
    }
}

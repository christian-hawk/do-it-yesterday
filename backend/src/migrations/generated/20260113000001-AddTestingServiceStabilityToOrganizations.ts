import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTestingServiceStabilityToOrganizations20260113000001 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE organizations
            ADD COLUMN testing_service_stability BOOLEAN NOT NULL DEFAULT false
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE organizations
            DROP COLUMN testing_service_stability
        `);
    }
}

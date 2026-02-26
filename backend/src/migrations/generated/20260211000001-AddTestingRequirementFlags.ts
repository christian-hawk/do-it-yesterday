import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTestingRequirementFlags1739260800001 implements MigrationInterface {
    name = 'AddTestingRequirementFlags1739260800001';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            ADD COLUMN "is_identity" boolean NOT NULL DEFAULT false,
            ADD COLUMN "is_confirmatory" boolean NOT NULL DEFAULT false,
            ADD COLUMN "is_release" boolean NOT NULL DEFAULT false,
            ADD COLUMN "is_full" boolean NOT NULL DEFAULT false
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            DROP COLUMN "is_full",
            DROP COLUMN "is_release",
            DROP COLUMN "is_confirmatory",
            DROP COLUMN "is_identity"
        `);
    }
}

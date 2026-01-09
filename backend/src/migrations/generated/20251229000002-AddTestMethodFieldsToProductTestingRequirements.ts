import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTestMethodFieldsToProductTestingRequirements20251229000002 implements MigrationInterface {
    name = 'AddTestMethodFieldsToProductTestingRequirements20251229000002';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            ADD COLUMN "test_revision" text
        `);

        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            ADD COLUMN "test_validation" text
        `);

        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            ADD COLUMN "test_validation_approval_date" date
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            DROP COLUMN "test_validation_approval_date"
        `);

        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            DROP COLUMN "test_validation"
        `);

        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            DROP COLUMN "test_revision"
        `);
    }
}

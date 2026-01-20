import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameTestTypeAndAddFieldsToProductTestingRequirements20260115000000 implements MigrationInterface {
    name = 'RenameTestTypeAndAddFieldsToProductTestingRequirements20260115000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            RENAME COLUMN "test_type" TO "test_method"
        `);

        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            ADD COLUMN "test_description" text
        `);

        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            ADD COLUMN "test_specifications" text
        `);

    }

    public async down(queryRunner: QueryRunner): Promise<void> {

        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            DROP COLUMN "test_specifications"
        `);

        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            DROP COLUMN "test_description"
        `);

        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            RENAME COLUMN "test_method" TO "test_type"
        `);
    }
}

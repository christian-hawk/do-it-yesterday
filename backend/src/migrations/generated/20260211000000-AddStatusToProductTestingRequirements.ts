import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStatusToProductTestingRequirements1739260800000 implements MigrationInterface {
    name = 'AddStatusToProductTestingRequirements1739260800000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            ADD COLUMN "status" varchar(20) NOT NULL DEFAULT 'Complete'
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            DROP COLUMN "status"
        `);
    }
}

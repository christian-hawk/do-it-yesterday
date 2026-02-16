import { MigrationInterface, QueryRunner } from 'typeorm';

export class IncreaseTestMethodColumnLength1707817600000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE "product_testing_requirements" ALTER COLUMN "test_method" TYPE varchar(256)`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE "product_testing_requirements" ALTER COLUMN "test_method" TYPE varchar(100)`,
        );
    }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSoldByToProductSampleRequirements20250304000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            ADD COLUMN "sold_by" varchar(255) NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            DROP COLUMN "sold_by"
        `);
    }
}

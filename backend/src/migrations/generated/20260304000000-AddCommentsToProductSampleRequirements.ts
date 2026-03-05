import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCommentsToProductSampleRequirements20260304000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            ADD COLUMN "comments" text NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            DROP COLUMN "comments"
        `);
    }
}

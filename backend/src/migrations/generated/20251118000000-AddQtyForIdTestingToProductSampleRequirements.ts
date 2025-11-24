import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddQtyForIdTestingToProductSampleRequirements20251118000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            ADD COLUMN "qty_for_id_testing" varchar(100) NULL;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            DROP COLUMN "qty_for_id_testing";
        `);
    }
}

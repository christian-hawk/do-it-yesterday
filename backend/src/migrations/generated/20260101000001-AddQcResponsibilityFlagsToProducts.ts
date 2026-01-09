import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddQcResponsibilityFlagsToProducts20260101000001 implements MigrationInterface {
    name = 'AddQcResponsibilityFlagsToProducts20260101000001';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "products"
            ADD COLUMN "qc_gvp_responsible_for_pv" boolean
        `);

        await queryRunner.query(`
            ALTER TABLE "products"
            ADD COLUMN "qc_regulatory_responsible_for_product_lifecycle" boolean
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "products"
            DROP COLUMN "qc_regulatory_responsible_for_product_lifecycle"
        `);

        await queryRunner.query(`
            ALTER TABLE "products"
            DROP COLUMN "qc_gvp_responsible_for_pv"
        `);
    }
}

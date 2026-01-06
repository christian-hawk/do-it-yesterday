import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRegulatoryFieldsToProducts20251229000000 implements MigrationInterface {
    name = 'AddRegulatoryFieldsToProducts20251229000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "products"
            ADD COLUMN "product_item_code" character varying(256)
        `);

        await queryRunner.query(`
            ALTER TABLE "products"
            ADD COLUMN "mra_status" character varying(256)
        `);

        await queryRunner.query(`
            ALTER TABLE "products"
            ADD COLUMN "pics_status" character varying(256)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "products"
            DROP COLUMN "pics_status"
        `);

        await queryRunner.query(`
            ALTER TABLE "products"
            DROP COLUMN "mra_status"
        `);

        await queryRunner.query(`
            ALTER TABLE "products"
            DROP COLUMN "product_item_code"
        `);
    }
}

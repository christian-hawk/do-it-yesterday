import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUicFieldsToProducts20251229000003 implements MigrationInterface {
    name = 'AddUicFieldsToProducts20251229000003';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "products"
            ADD COLUMN "uic_description" text
        `);

        await queryRunner.query(`
            ALTER TABLE "products"
            ADD COLUMN "uic_expiry" date
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "products"
            DROP COLUMN "uic_expiry"
        `);

        await queryRunner.query(`
            ALTER TABLE "products"
            DROP COLUMN "uic_description"
        `);
    }
}

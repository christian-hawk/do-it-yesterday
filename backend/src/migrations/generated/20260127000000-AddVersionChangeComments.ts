import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddVersionChangeComments20260127000000 implements MigrationInterface {
    name = 'AddVersionChangeComments20260127000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cir_version_changes"
            ADD COLUMN IF NOT EXISTS "comment" text
        `);

        await queryRunner.query(`
            ALTER TABLE "product_version_changes"
            ADD COLUMN IF NOT EXISTS "comment" text
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "product_version_changes" DROP COLUMN IF EXISTS "comment"`);
        await queryRunner.query(`ALTER TABLE "cir_version_changes" DROP COLUMN IF EXISTS "comment"`);
    }
}

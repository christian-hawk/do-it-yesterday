import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNoteFieldsToProductSampleRequirements20251107000000 implements MigrationInterface {
    name = 'AddNoteFieldsToProductSampleRequirements20251107000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            ADD COLUMN "note_for_testing" text
        `);

        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            ADD COLUMN "note_for_qc" text
        `);

        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            ADD COLUMN "note_for_retains" text
        `);

        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            ADD COLUMN "note_for_other_samples" text
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            DROP COLUMN "note_for_other_samples"
        `);

        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            DROP COLUMN "note_for_retains"
        `);

        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            DROP COLUMN "note_for_qc"
        `);

        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            DROP COLUMN "note_for_testing"
        `);
    }
}

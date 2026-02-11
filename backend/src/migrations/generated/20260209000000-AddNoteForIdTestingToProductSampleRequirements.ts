import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNoteForIdTestingToProductSampleRequirements20260209000000 implements MigrationInterface {
    name = 'AddNoteForIdTestingToProductSampleRequirements20260209000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            ADD COLUMN "note_for_id_testing" text
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_sample_requirements"
            DROP COLUMN "note_for_id_testing"
        `);
    }
}

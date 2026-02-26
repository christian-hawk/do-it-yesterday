import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMatchedCompleteRequirementId1739433600000 implements MigrationInterface {
    name = 'AddMatchedCompleteRequirementId1739433600000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            ADD COLUMN "matched_complete_requirement_id" uuid NULL
        `);

        await queryRunner.query(`
            CREATE INDEX "idx_product_testing_requirements_matched_complete"
            ON "product_testing_requirements" ("matched_complete_requirement_id")
            WHERE "matched_complete_requirement_id" IS NOT NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP INDEX IF EXISTS "idx_product_testing_requirements_matched_complete"
        `);

        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements"
            DROP COLUMN "matched_complete_requirement_id"
        `);
    }
}

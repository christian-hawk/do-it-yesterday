import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMlExtractionContextToImportDocuments20260126000000 implements MigrationInterface {
    name = 'AddMlExtractionContextToImportDocuments20260126000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE "approved_carrier_documents" ADD COLUMN IF NOT EXISTS "ml_extraction_context" jsonb DEFAULT NULL`,
        );
        await queryRunner.query(
            `ALTER TABLE "finished_product_specification_documents" ADD COLUMN IF NOT EXISTS "ml_extraction_context" jsonb DEFAULT NULL`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE "finished_product_specification_documents" DROP COLUMN IF EXISTS "ml_extraction_context"`,
        );
        await queryRunner.query(
            `ALTER TABLE "approved_carrier_documents" DROP COLUMN IF EXISTS "ml_extraction_context"`,
        );
    }
}

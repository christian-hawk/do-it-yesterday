import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFPSDocumentMetadata1739577600000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE "finished_product_specification_documents"
             ADD COLUMN IF NOT EXISTS "document_title" text,
             ADD COLUMN IF NOT EXISTS "document_version" text,
             ADD COLUMN IF NOT EXISTS "document_number" text`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE "finished_product_specification_documents"
             DROP COLUMN IF EXISTS "document_title",
             DROP COLUMN IF EXISTS "document_version",
             DROP COLUMN IF EXISTS "document_number"`,
        );
    }
}

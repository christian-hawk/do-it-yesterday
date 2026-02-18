import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTestingCategoryToShipmentDocuments1739714400000 implements MigrationInterface {
    name = 'AddTestingCategoryToShipmentDocuments1739714400000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "shipment_documents"
            ADD COLUMN "testing_category" varchar(255) NULL
        `);

        await queryRunner.query(`
            COMMENT ON COLUMN "shipment_documents"."testing_category" IS 
            'Testing category for CertificateOfAnalysis documents: RELEASE, FULL, CONFIRMATORY, IDENTITY'
        `);

        await queryRunner.query(`
            CREATE INDEX "idx_shipment_documents_testing_category" 
            ON "shipment_documents" ("testing_category")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP INDEX "idx_shipment_documents_testing_category"
        `);

        await queryRunner.query(`
            ALTER TABLE "shipment_documents"
            DROP COLUMN "testing_category"
        `);
    }
}

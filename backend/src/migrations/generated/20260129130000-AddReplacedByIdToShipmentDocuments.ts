import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddReplacedByIdToShipmentDocuments1738155600000 implements MigrationInterface {
    name = 'AddReplacedByIdToShipmentDocuments1738155600000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add replaced_by_id column to track when a document has been superseded by a replacement
        // When this is not null, the document's parsed data should be excluded from Review Parsed Data view
        await queryRunner.query(`
            ALTER TABLE "shipment_documents"
            ADD COLUMN IF NOT EXISTS "replaced_by_id" uuid NULL
        `);

        // Add foreign key constraint (self-referencing)
        await queryRunner.query(`
            DO $$ BEGIN
                ALTER TABLE "shipment_documents"
                ADD CONSTRAINT "FK_shipment_documents_replaced_by"
                FOREIGN KEY ("replaced_by_id")
                REFERENCES "shipment_documents"("id")
                ON DELETE SET NULL;
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$
        `);

        // Add index for efficient querying of non-replaced documents
        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS "IDX_shipment_documents_replaced_by_id"
            ON "shipment_documents" ("replaced_by_id")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_shipment_documents_replaced_by_id"`);
        await queryRunner.query(`ALTER TABLE "shipment_documents" DROP CONSTRAINT IF EXISTS "FK_shipment_documents_replaced_by"`);
        await queryRunner.query(`ALTER TABLE "shipment_documents" DROP COLUMN IF EXISTS "replaced_by_id"`);
    }
}

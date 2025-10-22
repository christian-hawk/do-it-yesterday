import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddConfidenceToShipmentDocuments20251020000000 implements MigrationInterface {
    name = 'AddConfidenceToShipmentDocuments20251020000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add confidence column (DECIMAL for precise percentage storage, 0-1 range)
        await queryRunner.query(`
            ALTER TABLE shipment_documents
            ADD COLUMN IF NOT EXISTS confidence DECIMAL(5, 4) NULL
        `);

        // Add comment to column for documentation
        await queryRunner.query(`
            COMMENT ON COLUMN shipment_documents.confidence
            IS 'Document-level confidence score from ML pipeline (0-1 range, e.g., 0.9696 = 96.96%)'
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop column
        await queryRunner.query(`
            ALTER TABLE shipment_documents
            DROP COLUMN IF EXISTS confidence
        `);
    }
}

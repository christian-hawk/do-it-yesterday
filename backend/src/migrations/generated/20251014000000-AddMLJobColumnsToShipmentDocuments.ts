import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMLJobColumnsToShipmentDocuments20251014000000 implements MigrationInterface {
    name = 'AddMLJobColumnsToShipmentDocuments20251014000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add ml_job_id column
        await queryRunner.query(`
            ALTER TABLE shipment_documents
            ADD COLUMN IF NOT EXISTS ml_job_id TEXT NULL
        `);

        // Add ml_error_message column
        await queryRunner.query(`
            ALTER TABLE shipment_documents
            ADD COLUMN IF NOT EXISTS ml_error_message TEXT NULL
        `);

        // Add index on ml_job_id for lookups
        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_shipment_documents_ml_job_id
            ON shipment_documents(ml_job_id)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop index
        await queryRunner.query(`
            DROP INDEX IF EXISTS idx_shipment_documents_ml_job_id
        `);

        // Drop columns
        await queryRunner.query(`
            ALTER TABLE shipment_documents
            DROP COLUMN IF EXISTS ml_error_message
        `);

        await queryRunner.query(`
            ALTER TABLE shipment_documents
            DROP COLUMN IF EXISTS ml_job_id
        `);
    }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Create cir_documents table for storing Client Information Record document metadata
 * 
 * This table stores metadata about PDF documents uploaded for client information records,
 * including S3 storage information, ML processing status, and confidence scores.
 */
export class CreateCirDocumentsTable20250122000000 implements MigrationInterface {
    name = 'CreateCirDocumentsTable20250122000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create cir_documents table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS cir_documents (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                client_information_record_id uuid REFERENCES client_information_records(id) ON DELETE CASCADE,
                type text NOT NULL,
                filename text NOT NULL,
                mime_type text,
                storage_uri text,
                sha256 text,
                uploaded_at timestamptz,
                parsed_at timestamptz,
                parse_status text,
                ml_job_id text,
                ml_error_message text,
                confidence DECIMAL(5, 4) NULL,
                created_at timestamp NOT NULL DEFAULT now(),
                updated_at timestamp NOT NULL DEFAULT now(),
                deleted_at timestamp
            )
        `);

        // Create indexes for common queries
        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_cir_documents_client_record_id 
            ON cir_documents(client_information_record_id)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_cir_documents_type 
            ON cir_documents(type)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_cir_documents_parse_status 
            ON cir_documents(parse_status)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_cir_documents_ml_job_id 
            ON cir_documents(ml_job_id)
        `);

        // Add comments for documentation
        await queryRunner.query(`
            COMMENT ON TABLE cir_documents IS 
            'Stores metadata for PDF documents uploaded for Client Information Records'
        `);

        await queryRunner.query(`
            COMMENT ON COLUMN cir_documents.parse_status IS 
            'Document parsing status: Pending, Parsing, Parsed, Failed'
        `);

        await queryRunner.query(`
            COMMENT ON COLUMN cir_documents.confidence IS 
            'Document-level confidence score from ML pipeline (0-1 range, e.g., 0.9696 = 96.96%)'
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes
        await queryRunner.query(`
            DROP INDEX IF EXISTS idx_cir_documents_ml_job_id
        `);

        await queryRunner.query(`
            DROP INDEX IF EXISTS idx_cir_documents_parse_status
        `);

        await queryRunner.query(`
            DROP INDEX IF EXISTS idx_cir_documents_type
        `);

        await queryRunner.query(`
            DROP INDEX IF EXISTS idx_cir_documents_client_record_id
        `);

        // Drop table
        await queryRunner.query(`
            DROP TABLE IF EXISTS cir_documents
        `);
    }
}


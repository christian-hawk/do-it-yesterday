import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Create mpd_documents table for storing Master Product Database document metadata
 * 
 * This table stores metadata about PDF/Excel documents uploaded for master product database,
 * including S3 storage information, ML processing status, and confidence scores.
 */
export class CreateMpdDocumentsTable20250122000002 implements MigrationInterface {
    name = 'CreateMpdDocumentsTable20250122000002';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create mpd_documents table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS mpd_documents (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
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
            CREATE INDEX IF NOT EXISTS idx_mpd_documents_type 
            ON mpd_documents(type)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_mpd_documents_parse_status 
            ON mpd_documents(parse_status)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_mpd_documents_ml_job_id 
            ON mpd_documents(ml_job_id)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_mpd_documents_created_at 
            ON mpd_documents(created_at)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes
        await queryRunner.query(`DROP INDEX IF EXISTS idx_mpd_documents_created_at`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_mpd_documents_ml_job_id`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_mpd_documents_parse_status`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_mpd_documents_type`);

        // Drop table
        await queryRunner.query(`DROP TABLE IF EXISTS mpd_documents`);
    }
}


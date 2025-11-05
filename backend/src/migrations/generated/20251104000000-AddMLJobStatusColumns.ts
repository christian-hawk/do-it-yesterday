import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Add ML Job Status columns to cir_documents and mpd_documents tables
 *
 * This migration adds columns to track the real-time status of ML jobs:
 * - ml_job_status: Current status from ML pipeline (PENDING, RUNNING, COMPLETED, FAILED, REJECTED)
 * - ml_processing_started_at: When ML processing began
 * - ml_processing_completed_at: When ML processing finished
 * - ml_validation_status: Validation status (VALID, LOW_CONFIDENCE)
 */
export class AddMLJobStatusColumns20251104000000 implements MigrationInterface {
    name = 'AddMLJobStatusColumns20251104000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add columns to cir_documents table
        await queryRunner.query(`
            ALTER TABLE cir_documents
            ADD COLUMN IF NOT EXISTS ml_job_status text,
            ADD COLUMN IF NOT EXISTS ml_processing_started_at timestamptz,
            ADD COLUMN IF NOT EXISTS ml_processing_completed_at timestamptz,
            ADD COLUMN IF NOT EXISTS ml_validation_status text
        `);

        // Create index on ml_job_status for efficient querying of in-process documents
        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_cir_documents_ml_job_status
            ON cir_documents(ml_job_status)
        `);

        // Add columns to mpd_documents table
        await queryRunner.query(`
            ALTER TABLE mpd_documents
            ADD COLUMN IF NOT EXISTS ml_job_status text,
            ADD COLUMN IF NOT EXISTS ml_processing_started_at timestamptz,
            ADD COLUMN IF NOT EXISTS ml_processing_completed_at timestamptz,
            ADD COLUMN IF NOT EXISTS ml_validation_status text
        `);

        // Create index on ml_job_status for efficient querying of in-process documents
        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_mpd_documents_ml_job_status
            ON mpd_documents(ml_job_status)
        `);

        // Add comments for documentation
        await queryRunner.query(`
            COMMENT ON COLUMN cir_documents.ml_job_status IS
            'Current status of ML job: PENDING, RUNNING, COMPLETED, FAILED, REJECTED'
        `);

        await queryRunner.query(`
            COMMENT ON COLUMN cir_documents.ml_validation_status IS
            'Validation status from ML pipeline: VALID, LOW_CONFIDENCE'
        `);

        await queryRunner.query(`
            COMMENT ON COLUMN mpd_documents.ml_job_status IS
            'Current status of ML job: PENDING, RUNNING, COMPLETED, FAILED, REJECTED'
        `);

        await queryRunner.query(`
            COMMENT ON COLUMN mpd_documents.ml_validation_status IS
            'Validation status from ML pipeline: VALID, LOW_CONFIDENCE'
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes
        await queryRunner.query(`
            DROP INDEX IF EXISTS idx_cir_documents_ml_job_status
        `);

        await queryRunner.query(`
            DROP INDEX IF EXISTS idx_mpd_documents_ml_job_status
        `);

        // Drop columns from cir_documents
        await queryRunner.query(`
            ALTER TABLE cir_documents
            DROP COLUMN IF EXISTS ml_job_status,
            DROP COLUMN IF EXISTS ml_processing_started_at,
            DROP COLUMN IF EXISTS ml_processing_completed_at,
            DROP COLUMN IF EXISTS ml_validation_status
        `);

        // Drop columns from mpd_documents
        await queryRunner.query(`
            ALTER TABLE mpd_documents
            DROP COLUMN IF EXISTS ml_job_status,
            DROP COLUMN IF EXISTS ml_processing_started_at,
            DROP COLUMN IF EXISTS ml_processing_completed_at,
            DROP COLUMN IF EXISTS ml_validation_status
        `);
    }
}

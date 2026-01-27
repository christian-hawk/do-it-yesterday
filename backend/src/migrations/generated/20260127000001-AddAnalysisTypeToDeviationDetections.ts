import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Add analysis_type column to deviation_detections table
 *
 * Supports two analysis types:
 * - 'mentions': Find deviation references within documents
 * - 'cross_document': Find inconsistencies between documents
 */
export class AddAnalysisTypeToDeviationDetections20260127000001 implements MigrationInterface {
    name = 'AddAnalysisTypeToDeviationDetections20260127000001';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add analysis_type column with default value
        await queryRunner.query(`
            ALTER TABLE "deviation_detections"
            ADD COLUMN IF NOT EXISTS "analysis_type" varchar(20) NOT NULL DEFAULT 'cross_document'
        `);

        // Add index for analysis_type lookups
        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS "IDX_deviation_detections_analysis_type"
            ON "deviation_detections" ("analysis_type")
        `);

        // Update composite index for cache lookups to include analysis_type
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_deviation_detections_cache_lookup"`);
        await queryRunner.query(`
            CREATE INDEX "IDX_deviation_detections_cache_lookup"
            ON "deviation_detections" ("shipment_id", "documents_hash", "analysis_type")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Restore original cache lookup index
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_deviation_detections_cache_lookup"`);
        await queryRunner.query(`
            CREATE INDEX "IDX_deviation_detections_cache_lookup"
            ON "deviation_detections" ("shipment_id", "documents_hash")
        `);

        // Drop analysis_type index
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_deviation_detections_analysis_type"`);

        // Drop analysis_type column
        await queryRunner.query(`
            ALTER TABLE "deviation_detections"
            DROP COLUMN IF EXISTS "analysis_type"
        `);
    }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Create deviation_detections table for AI-powered deviation detection results
 *
 * This migration creates a table to store the results of Gemini-powered deviation
 * detection analysis. Results are cached based on a hash of the documents analyzed.
 */
export class CreateDeviationDetectionsTable20260127000000 implements MigrationInterface {
    name = 'CreateDeviationDetectionsTable20260127000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create deviation_detections table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "deviation_detections" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "shipment_id" uuid NOT NULL,
                "documents_hash" text NOT NULL,
                "documents_analyzed" jsonb NOT NULL DEFAULT '[]',
                "deviations_found" jsonb NOT NULL DEFAULT '[]',
                "ai_summary" text,
                "confidence" numeric(4,3),
                "status" varchar(20) NOT NULL DEFAULT 'pending',
                "error_message" text,
                "analyzed_at" TIMESTAMP,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_deviation_detections" PRIMARY KEY ("id")
            )
        `);

        // Add foreign key constraint to shipments table
        await queryRunner.query(`
            ALTER TABLE "deviation_detections"
            ADD CONSTRAINT "FK_deviation_detections_shipment_id"
            FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE
        `);

        // Add indexes for common queries
        await queryRunner.query(`
            CREATE INDEX "IDX_deviation_detections_shipment_id"
            ON "deviation_detections" ("shipment_id")
        `);

        // Composite index for cache lookups (shipment_id + documents_hash)
        await queryRunner.query(`
            CREATE INDEX "IDX_deviation_detections_cache_lookup"
            ON "deviation_detections" ("shipment_id", "documents_hash")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_deviation_detections_status"
            ON "deviation_detections" ("status")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_deviation_detections_status"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_deviation_detections_cache_lookup"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_deviation_detections_shipment_id"`);

        // Drop foreign key constraint
        await queryRunner.query(`
            ALTER TABLE "deviation_detections"
            DROP CONSTRAINT IF EXISTS "FK_deviation_detections_shipment_id"
        `);

        // Drop table
        await queryRunner.query(`DROP TABLE IF EXISTS "deviation_detections"`);
    }
}

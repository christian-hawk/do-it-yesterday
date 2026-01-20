import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFinishedProductSpecificationDocumentsTable20260116000000 implements MigrationInterface {
    name = 'CreateFinishedProductSpecificationDocumentsTable20260116000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS finished_product_specification_documents (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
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
                ml_job_status text,
                ml_processing_started_at timestamptz,
                ml_processing_completed_at timestamptz,
                ml_validation_status text,
                created_at timestamp NOT NULL DEFAULT now(),
                updated_at timestamp NOT NULL DEFAULT now(),
                deleted_at timestamp
            )
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_fps_documents_product_id
            ON finished_product_specification_documents(product_id)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_fps_documents_ml_job_id
            ON finished_product_specification_documents(ml_job_id)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_fps_documents_ml_job_status
            ON finished_product_specification_documents(ml_job_status)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_fps_documents_parse_status
            ON finished_product_specification_documents(parse_status)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS idx_fps_documents_parse_status`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_fps_documents_ml_job_status`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_fps_documents_ml_job_id`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_fps_documents_product_id`);
        await queryRunner.query(`DROP TABLE IF EXISTS finished_product_specification_documents`);
    }
}

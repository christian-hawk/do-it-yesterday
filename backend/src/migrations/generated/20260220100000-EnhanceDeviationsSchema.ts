import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnhanceDeviationsSchema20260220100000 implements MigrationInterface {
    name = 'EnhanceDeviationsSchema20260220100000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add new columns to product_deviations
        await queryRunner.query(`ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS source varchar(20) DEFAULT 'Internal'`);
        await queryRunner.query(`ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS shipment_id uuid`);
        await queryRunner.query(`ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS lot_number varchar(100)`);
        await queryRunner.query(`ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS corrective_action text`);
        await queryRunner.query(`ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS preventive_action text`);
        await queryRunner.query(`ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS source_document_id uuid`);

        // Foreign keys
        await queryRunner.query(`
            ALTER TABLE product_deviations ADD CONSTRAINT fk_deviation_shipment
            FOREIGN KEY (shipment_id) REFERENCES shipments(id) ON DELETE SET NULL
        `);
        await queryRunner.query(`
            ALTER TABLE product_deviations ADD CONSTRAINT fk_deviation_source_document
            FOREIGN KEY (source_document_id) REFERENCES shipment_documents(id) ON DELETE SET NULL
        `);

        // Indexes
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_product_deviations_shipment ON product_deviations(shipment_id)`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_product_deviations_source ON product_deviations(source)`);

        // Drop unused deviations table from shipments module
        await queryRunner.query(`DROP TABLE IF EXISTS deviations`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Re-create unused deviations table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS deviations (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                shipment_id uuid NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
                source text,
                deviation_number text,
                title text,
                description text,
                status text,
                opened_at date,
                closed_at date,
                created_at timestamptz NOT NULL DEFAULT now(),
                updated_at timestamptz NOT NULL DEFAULT now(),
                deleted_at timestamptz
            )
        `);

        // Drop indexes
        await queryRunner.query(`DROP INDEX IF EXISTS idx_product_deviations_source`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_product_deviations_shipment`);

        // Drop foreign keys
        await queryRunner.query(`ALTER TABLE product_deviations DROP CONSTRAINT IF EXISTS fk_deviation_source_document`);
        await queryRunner.query(`ALTER TABLE product_deviations DROP CONSTRAINT IF EXISTS fk_deviation_shipment`);

        // Drop columns
        await queryRunner.query(`ALTER TABLE product_deviations DROP COLUMN IF EXISTS source_document_id`);
        await queryRunner.query(`ALTER TABLE product_deviations DROP COLUMN IF EXISTS preventive_action`);
        await queryRunner.query(`ALTER TABLE product_deviations DROP COLUMN IF EXISTS corrective_action`);
        await queryRunner.query(`ALTER TABLE product_deviations DROP COLUMN IF EXISTS lot_number`);
        await queryRunner.query(`ALTER TABLE product_deviations DROP COLUMN IF EXISTS shipment_id`);
        await queryRunner.query(`ALTER TABLE product_deviations DROP COLUMN IF EXISTS source`);
    }
}

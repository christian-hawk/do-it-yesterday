import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateShipmentRefTrigger20260203000001 implements MigrationInterface {
    name = 'CreateShipmentRefTrigger20260203000001';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Drop old sequence if it exists (from previous approach)
        await queryRunner.query(`DROP SEQUENCE IF EXISTS shipment_ref_seq;`);

        // Create the trigger function that auto-generates DAP-XXXXX on insert
        await queryRunner.query(`
            CREATE OR REPLACE FUNCTION generate_shipment_ref()
            RETURNS TRIGGER AS $$
            DECLARE
                next_val bigint;
            BEGIN
                -- Only generate if shipment_ref is NULL or empty
                IF NEW.shipment_ref IS NULL OR NEW.shipment_ref = '' THEN
                    -- Advisory lock to serialize concurrent inserts (lock key = 987654321)
                    PERFORM pg_advisory_xact_lock(987654321);

                    -- Get highest existing DAP- number and increment
                    SELECT COALESCE(
                        MAX(CAST(regexp_replace(shipment_ref, '^DAP-', '') AS bigint)),
                        0
                    ) + 1
                    INTO next_val
                    FROM shipments
                    WHERE shipment_ref ~ '^DAP-[0-9]+$';

                    NEW.shipment_ref := 'DAP-' || LPAD(next_val::text, 5, '0');
                END IF;

                RETURN NEW;
            END;
            $$ LANGUAGE plpgsql;
        `);

        // Attach the trigger to the shipments table
        await queryRunner.query(`
            DROP TRIGGER IF EXISTS trg_generate_shipment_ref ON shipments;
            CREATE TRIGGER trg_generate_shipment_ref
            BEFORE INSERT ON shipments
            FOR EACH ROW
            EXECUTE FUNCTION generate_shipment_ref();
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TRIGGER IF EXISTS trg_generate_shipment_ref ON shipments;`);
        await queryRunner.query(`DROP FUNCTION IF EXISTS generate_shipment_ref();`);
    }
}

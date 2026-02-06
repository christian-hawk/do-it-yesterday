import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateShipmentRefSequence20260203000001 implements MigrationInterface {
    name = 'CreateShipmentRefSequence20260203000001';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relkind = 'S' AND relname = 'shipment_ref_seq') THEN
                CREATE SEQUENCE shipment_ref_seq START 1 INCREMENT 1;
            END IF;
        END $$;`);

        // Initialize / catch up the sequence based on existing DAP-* refs (if any)
        await queryRunner.query(`
            SELECT setval(
                'shipment_ref_seq',
                GREATEST(t.max_val, 1),
                t.max_val > 0
            )
            FROM (
                SELECT COALESCE(
                    MAX(CAST(regexp_replace(shipment_ref, '^DAP-', '') AS bigint)),
                    0
                ) AS max_val
                FROM shipments
                WHERE shipment_ref ~ '^DAP-[0-9]+$'
            ) t;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP SEQUENCE IF EXISTS shipment_ref_seq;`);
    }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStorageUriAndExecutedByToShipmentSteps20251222193300 implements MigrationInterface {
    name = 'AddStorageUriAndExecutedByToShipmentSteps20251222193300';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE shipment_steps ADD COLUMN IF NOT EXISTS storage_uri text`);

        await queryRunner.query(`ALTER TABLE shipment_steps ADD COLUMN IF NOT EXISTS executed_by uuid`);

        await queryRunner.query(`DO $$ BEGIN
            IF NOT EXISTS (
                SELECT 1
                FROM information_schema.table_constraints tc
                WHERE tc.constraint_type = 'FOREIGN KEY'
                  AND tc.table_name = 'shipment_steps'
                  AND tc.constraint_name = 'fk_shipment_steps_executed_by_users'
            ) THEN
                ALTER TABLE shipment_steps
                ADD CONSTRAINT fk_shipment_steps_executed_by_users
                FOREIGN KEY (executed_by)
                REFERENCES users(id)
                ON DELETE SET NULL;
            END IF;
        END $$;`);

        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS idx_shipment_steps_shipment_order ON shipment_steps(shipment_id, step_order)`,
        );
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_shipment_steps_executed_by ON shipment_steps(executed_by)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE shipment_steps DROP CONSTRAINT IF EXISTS fk_shipment_steps_executed_by_users`);
        await queryRunner.query(`ALTER TABLE shipment_steps DROP COLUMN IF EXISTS executed_by`);
        await queryRunner.query(`ALTER TABLE shipment_steps DROP COLUMN IF EXISTS storage_uri`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_shipment_steps_executed_by`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_shipment_steps_shipment_order`);
    }
}

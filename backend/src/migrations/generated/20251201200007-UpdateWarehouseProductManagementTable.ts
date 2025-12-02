import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateWarehouseProductManagementTable20251201200007 implements MigrationInterface {
    name = 'UpdateWarehouseProductManagementTable20251201200007';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Rename columns to match entity naming
        await queryRunner.query(`
            DO $$
            BEGIN
                -- Rename storage_ambient_15_30c to storage_ambient_15_30_c
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'warehouse_product_management'
                    AND column_name = 'storage_ambient_15_30c'
                ) THEN
                    ALTER TABLE "warehouse_product_management"
                    RENAME COLUMN "storage_ambient_15_30c" TO "storage_ambient_15_30_c";
                END IF;

                -- Rename storage_refrigerated_2_8c to storage_cold_chain_2_8_c
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'warehouse_product_management'
                    AND column_name = 'storage_refrigerated_2_8c'
                ) THEN
                    ALTER TABLE "warehouse_product_management"
                    RENAME COLUMN "storage_refrigerated_2_8c" TO "storage_cold_chain_2_8_c";
                END IF;
            END $$;
        `);

        // Drop columns not in entity
        await queryRunner.query(`
            ALTER TABLE "warehouse_product_management"
            DROP COLUMN IF EXISTS "storage_frozen_minus_20c",
            DROP COLUMN IF EXISTS "storage_controlled_room_temp"
        `);

        // Add missing columns
        await queryRunner.query(`
            ALTER TABLE "warehouse_product_management"
            ADD COLUMN IF NOT EXISTS "storage_ambient_15_25_c" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "storage_aerosol_cage" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "storage_controlled_drug_cage" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "storage_other_desc" varchar(255),
            ADD COLUMN IF NOT EXISTS "product_tracking_unit" varchar(50),
            ADD COLUMN IF NOT EXISTS "wms_screenshot_on_receipt" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "wms_screenshot_on_disposition" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "has_quarantine_area" boolean DEFAULT true,
            ADD COLUMN IF NOT EXISTS "has_cold_storage" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "has_humidity_control" boolean DEFAULT false,
            ADD COLUMN IF NOT EXISTS "inventory_on_zen_qms" boolean DEFAULT true,
            ADD COLUMN IF NOT EXISTS "notes" text
        `);

        // Add foreign key constraint
        await queryRunner.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_name = 'FK_warehouse_product_management_warehouse_detail_id'
                ) THEN
                    ALTER TABLE "warehouse_product_management"
                    ADD CONSTRAINT "FK_warehouse_product_management_warehouse_detail_id"
                    FOREIGN KEY ("warehouse_detail_id") REFERENCES "warehouse_details"("id") ON DELETE CASCADE;
                END IF;
            END $$;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key constraint
        await queryRunner.query(`
            ALTER TABLE "warehouse_product_management"
            DROP CONSTRAINT IF EXISTS "FK_warehouse_product_management_warehouse_detail_id"
        `);

        // Remove added columns
        await queryRunner.query(`
            ALTER TABLE "warehouse_product_management"
            DROP COLUMN IF EXISTS "storage_ambient_15_25_c",
            DROP COLUMN IF EXISTS "storage_aerosol_cage",
            DROP COLUMN IF EXISTS "storage_controlled_drug_cage",
            DROP COLUMN IF EXISTS "storage_other_desc",
            DROP COLUMN IF EXISTS "product_tracking_unit",
            DROP COLUMN IF EXISTS "wms_screenshot_on_receipt",
            DROP COLUMN IF EXISTS "wms_screenshot_on_disposition",
            DROP COLUMN IF EXISTS "has_quarantine_area",
            DROP COLUMN IF EXISTS "has_cold_storage",
            DROP COLUMN IF EXISTS "has_humidity_control",
            DROP COLUMN IF EXISTS "inventory_on_zen_qms",
            DROP COLUMN IF EXISTS "notes"
        `);

        // Add back removed columns
        await queryRunner.query(`
            ALTER TABLE "warehouse_product_management"
            ADD COLUMN "storage_frozen_minus_20c" boolean DEFAULT false,
            ADD COLUMN "storage_controlled_room_temp" boolean DEFAULT false
        `);

        // Rename columns back
        await queryRunner.query(`
            ALTER TABLE "warehouse_product_management"
            RENAME COLUMN "storage_cold_chain_2_8_c" TO "storage_refrigerated_2_8c"
        `);

        await queryRunner.query(`
            ALTER TABLE "warehouse_product_management"
            RENAME COLUMN "storage_ambient_15_30_c" TO "storage_ambient_15_30c"
        `);
    }
}

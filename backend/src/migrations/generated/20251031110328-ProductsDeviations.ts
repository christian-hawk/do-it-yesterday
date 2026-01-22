import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Create product_deviations table for product-related deviations
 * 
 * This migration creates a new product_deviations table separate from the existing
 * shipment deviations table. The table tracks quality deviations for products.
 */
export class ProductsDeviations20251031110328 implements MigrationInterface {
    name = 'ProductsDeviations20251031110328';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create product_deviations table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "product_deviations" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "deviation_number" varchar(50) UNIQUE,
                "description" text NOT NULL,
                "reference_note" text,
                "date_opened" date,
                "date_closed" date,
                "impact" text,
                "resolution" text,
                "status" varchar(50),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_product_deviations" PRIMARY KEY ("id")
            )
        `);

        // Add unique constraint on deviation_number
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_product_deviations_deviation_number" 
            ON "product_deviations" ("deviation_number")
        `);

        // Add foreign key constraint to products table
        await queryRunner.query(`
            ALTER TABLE "product_deviations" 
            ADD CONSTRAINT "FK_product_deviations_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        // Add indexes for common queries
        await queryRunner.query(`
            CREATE INDEX "IDX_product_deviations_product_id" 
            ON "product_deviations" ("product_id")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_product_deviations_status" 
            ON "product_deviations" ("status")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_product_deviations_date_opened" 
            ON "product_deviations" ("date_opened")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_product_deviations_date_opened"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_product_deviations_status"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_product_deviations_product_id"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_product_deviations_deviation_number"`);

        // Drop foreign key constraint
        await queryRunner.query(`
            ALTER TABLE "product_deviations" 
            DROP CONSTRAINT IF EXISTS "FK_product_deviations_product_id"
        `);

        // Drop table
        await queryRunner.query(`DROP TABLE IF EXISTS "product_deviations"`);
    }
}

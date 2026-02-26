import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProductVersioning20251211000000 implements MigrationInterface {
    name = 'AddProductVersioning20251211000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add version fields to products table
        await queryRunner.query(`
            ALTER TABLE "products"
            ADD COLUMN "version_major" integer NOT NULL DEFAULT 1,
            ADD COLUMN "version_minor" integer NOT NULL DEFAULT 0,
            ADD COLUMN "version_string" varchar(20) GENERATED ALWAYS AS (version_major || '.' || version_minor) STORED,
            ADD COLUMN "previous_version_id" uuid,
            ADD COLUMN "version_created_at" timestamp NOT NULL DEFAULT NOW(),
            ADD COLUMN "version_created_by" uuid,
            ADD CONSTRAINT "FK_products_previous_version" FOREIGN KEY ("previous_version_id") REFERENCES "products"("id") ON DELETE SET NULL,
            ADD CONSTRAINT "FK_products_version_creator" FOREIGN KEY ("version_created_by") REFERENCES "users"("id") ON DELETE SET NULL
        `);

        // Create product_version_changes table
        await queryRunner.query(`
            CREATE TABLE "product_version_changes" (
                "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                "product_id" uuid NOT NULL,
                "version_major" integer NOT NULL,
                "version_minor" integer NOT NULL,
                "change_type" varchar(50) NOT NULL,
                "field_name" varchar(255) NOT NULL,
                "field_label" varchar(255),
                "old_value" text,
                "new_value" text,
                "change_category" varchar(100),
                "created_by" uuid,
                "created_at" timestamp NOT NULL DEFAULT NOW(),
                CONSTRAINT "FK_product_version_changes_product" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE,
                CONSTRAINT "FK_product_version_changes_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL
            )
        `);

        // Create indexes for better query performance
        await queryRunner.query(`
            CREATE INDEX "IDX_product_version_changes_product_id" ON "product_version_changes" ("product_id")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_product_version_changes_version" ON "product_version_changes" ("product_id", "version_major", "version_minor")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_products_version_string" ON "products" ("version_string")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_products_product_name_client_number" ON "products" ("product_name", "client_product_number") WHERE "deleted_at" IS NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_products_product_name_client_number"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_products_version_string"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_product_version_changes_version"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_product_version_changes_product_id"`);

        // Drop product_version_changes table
        await queryRunner.query(`DROP TABLE IF EXISTS "product_version_changes"`);

        // Drop version fields from products table
        await queryRunner.query(`
            ALTER TABLE "products"
            DROP CONSTRAINT IF EXISTS "FK_products_version_creator",
            DROP CONSTRAINT IF EXISTS "FK_products_previous_version",
            DROP COLUMN IF EXISTS "version_created_by",
            DROP COLUMN IF EXISTS "version_created_at",
            DROP COLUMN IF EXISTS "previous_version_id",
            DROP COLUMN IF EXISTS "version_string",
            DROP COLUMN IF EXISTS "version_minor",
            DROP COLUMN IF EXISTS "version_major"
        `);
    }
}

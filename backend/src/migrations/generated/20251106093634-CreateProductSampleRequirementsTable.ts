import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProductSampleRequirementsTable20251106093634 implements MigrationInterface {
    name = 'CreateProductSampleRequirementsTable20251106093634';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "product_sample_requirements" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "package_size" varchar(255) NOT NULL,
                "qty_for_testing" varchar(100) NOT NULL,
                "qty_for_qc" varchar(100) NOT NULL,
                "qty_for_retains" varchar(100) NOT NULL,
                "qty_for_other_samples" varchar(100) NOT NULL,
                "notes" text,
                "created_at" timestamp NOT NULL DEFAULT now(),
                "updated_at" timestamp NOT NULL DEFAULT now(),
                "deleted_at" timestamp,
                CONSTRAINT "PK_product_sample_requirements" PRIMARY KEY ("id"),
                CONSTRAINT "FK_product_sample_requirements_product" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION
            )
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_product_sample_requirements_product_id" ON "product_sample_requirements" ("product_id")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_product_sample_requirements_product_id"`);
        await queryRunner.query(`DROP TABLE "product_sample_requirements"`);
    }
}

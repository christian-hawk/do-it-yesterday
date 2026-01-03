import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProductProcessValidationsTable20260102000001 implements MigrationInterface {
    name = 'CreateProductProcessValidationsTable20260102000001';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "product_process_validations" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "protocol_number" varchar(255),
                "report_number" varchar(255),
                "created_at" timestamp NOT NULL DEFAULT now(),
                "updated_at" timestamp NOT NULL DEFAULT now(),
                "deleted_at" timestamp,
                CONSTRAINT "PK_product_process_validations" PRIMARY KEY ("id"),
                CONSTRAINT "FK_product_process_validations_product" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION
            )
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_product_process_validations_product_id" ON "product_process_validations" ("product_id")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_product_process_validations_product_id"`);
        await queryRunner.query(`DROP TABLE "product_process_validations"`);
    }
}

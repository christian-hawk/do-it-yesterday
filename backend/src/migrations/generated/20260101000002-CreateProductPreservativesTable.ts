import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProductPreservativesTable20260101000002 implements MigrationInterface {
    name = 'CreateProductPreservativesTable20260101000002';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "product_preservatives" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "name" varchar(255) NOT NULL,
                "concentration" varchar(255),
                "created_at" timestamp NOT NULL DEFAULT now(),
                "updated_at" timestamp NOT NULL DEFAULT now(),
                "deleted_at" timestamp,
                CONSTRAINT "PK_product_preservatives" PRIMARY KEY ("id"),
                CONSTRAINT "FK_product_preservatives_product" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION
            )
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_product_preservatives_product_id" ON "product_preservatives" ("product_id")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_product_preservatives_product_id"`);
        await queryRunner.query(`DROP TABLE "product_preservatives"`);
    }
}

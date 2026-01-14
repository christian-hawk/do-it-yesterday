import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCirProcessConfigFieldsAndTables20260112000001 implements MigrationInterface {
    name = 'AddCirProcessConfigFieldsAndTables20260112000001';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "complaints_process_configs"
            ADD COLUMN IF NOT EXISTS "investigation_report_due_days" integer;
        `);

        await queryRunner.query(`
            ALTER TABLE "complaints_process_configs"
            ADD COLUMN IF NOT EXISTS "zen_project_due_days" integer;
        `);

        await queryRunner.query(`
            ALTER TABLE "pv_process_configs"
            ADD COLUMN IF NOT EXISTS "qnc_conducting_gvp_self_inspection" boolean NOT NULL DEFAULT false;
        `);

        await queryRunner.query(`
            ALTER TABLE "pv_process_configs"
            ADD COLUMN IF NOT EXISTS "gvp_self_inspection_frequency" varchar(255);
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "recall_process_config_sops" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "recall_process_config_id" uuid NOT NULL,
                "sop_id" uuid NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_recall_process_config_sops" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "regulatory_details" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "qc_manages_product_life_cycle" boolean NOT NULL DEFAULT false,
                "qc_reviews_master_documents" boolean NOT NULL DEFAULT false,
                "qc_manages_del" boolean NOT NULL DEFAULT false,
                "comments" text,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_regulatory_details" PRIMARY KEY ("id")
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS "regulatory_details"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "recall_process_config_sops"`);

        await queryRunner.query(`
            ALTER TABLE "pv_process_configs"
            DROP COLUMN IF EXISTS "gvp_self_inspection_frequency";
        `);

        await queryRunner.query(`
            ALTER TABLE "pv_process_configs"
            DROP COLUMN IF EXISTS "qnc_conducting_gvp_self_inspection";
        `);

        await queryRunner.query(`
            ALTER TABLE "complaints_process_configs"
            DROP COLUMN IF EXISTS "zen_project_due_days";
        `);

        await queryRunner.query(`
            ALTER TABLE "complaints_process_configs"
            DROP COLUMN IF EXISTS "investigation_report_due_days";
        `);

    }
}

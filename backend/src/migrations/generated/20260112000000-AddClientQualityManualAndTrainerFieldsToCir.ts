import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddClientQualityManualAndTrainerFieldsToCir20260112000000 implements MigrationInterface {
    name = 'AddClientQualityManualAndTrainerFieldsToCir20260112000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add CLIENT_QUALITY_MANUAL to entity_type_enum
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'entity_type_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE entity_type_enum ADD VALUE ''CLIENT_QUALITY_MANUAL''';
                    EXCEPTION
                        WHEN duplicate_object THEN NULL;
                    END;
                END IF;
            END
            $$;
        `);

        // Add columns to client_information_records table
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            ADD COLUMN "client_quality_manual_reference_number" varchar(50),
            ADD COLUMN "sop_training_provided" boolean DEFAULT false NOT NULL,
            ADD COLUMN "gmp_training_provided" boolean DEFAULT false NOT NULL,
            ADD COLUMN "gmp_training_delivery_electronically" boolean DEFAULT false NOT NULL,
            ADD COLUMN "gmp_training_delivery_onsite" boolean DEFAULT false NOT NULL,
            ADD COLUMN "gmp_training_arranged_by" varchar(255)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            DROP COLUMN "client_quality_manual_reference_number",
            DROP COLUMN "sop_training_provided",
            DROP COLUMN "gmp_training_provided",
            DROP COLUMN "gmp_training_delivery_electronically",
            DROP COLUMN "gmp_training_delivery_onsite",
            DROP COLUMN "gmp_training_arranged_by"
        `);

        // Note: Postgres enum values cannot be removed safely, so we don't remove CLIENT_QUALITY_MANUAL from entity_type_enum
    }
}

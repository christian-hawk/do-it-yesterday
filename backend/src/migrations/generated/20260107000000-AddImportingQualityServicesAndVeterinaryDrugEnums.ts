import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddImportingQualityServicesAndVeterinaryDrugEnums20260107000000 implements MigrationInterface {
    name = 'AddImportingQualityServicesAndVeterinaryDrugEnums20260107000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'services_provided_type_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE services_provided_type_enum ADD VALUE ''IMPORTING_QUALITY_SERVICES''';
                    EXCEPTION
                        WHEN duplicate_object THEN NULL;
                    END;
                END IF;
            END
            $$;
        `);

        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'client_information_records_services_provided_by_qc_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE client_information_records_services_provided_by_qc_enum ADD VALUE ''IMPORTING_QUALITY_SERVICES''';
                    EXCEPTION
                        WHEN duplicate_object THEN NULL;
                    END;
                END IF;
            END
            $$;
        `);

        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'general_overview_type_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE general_overview_type_enum ADD VALUE ''VETERINARY_DRUG''';
                    EXCEPTION
                        WHEN duplicate_object THEN NULL;
                    END;
                END IF;
            END
            $$;
        `);

        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'client_information_record_general_overview_overview_type_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE client_information_record_general_overview_overview_type_enum ADD VALUE ''VETERINARY_DRUG''';
                    EXCEPTION
                        WHEN duplicate_object THEN NULL;
                    END;
                END IF;
            END
            $$;
        `);
    }

    public async down(_queryRunner: QueryRunner): Promise<void> {
        return;
    }
}

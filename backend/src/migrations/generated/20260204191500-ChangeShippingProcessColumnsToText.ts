import { MigrationInterface, QueryRunner } from 'typeorm';

export class ChangeShippingProcessColumnsToText20260204191500 implements MigrationInterface {
    name = 'ChangeShippingProcessColumnsToText20260204191500';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "shipping_process_configs"
                ALTER COLUMN "heated_service_date_range" TYPE text USING "heated_service_date_range"::text,
                ALTER COLUMN "transportation_provider_name" TYPE text USING "transportation_provider_name"::text,
                ALTER COLUMN "logger_location" TYPE text USING "logger_location"::text,
                ALTER COLUMN "logger_type" TYPE text USING "logger_type"::text;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "shipping_process_configs"
                ALTER COLUMN "heated_service_date_range" TYPE varchar(100) USING left("heated_service_date_range", 100),
                ALTER COLUMN "transportation_provider_name" TYPE varchar(255) USING left("transportation_provider_name", 255),
                ALTER COLUMN "logger_location" TYPE varchar(255) USING left("logger_location", 255),
                ALTER COLUMN "logger_type" TYPE varchar(100) USING left("logger_type", 100);
        `);
    }
}

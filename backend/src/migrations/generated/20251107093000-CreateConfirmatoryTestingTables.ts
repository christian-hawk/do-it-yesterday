import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateConfirmatoryTestingTables20251107093000 implements MigrationInterface {
    name = 'CreateConfirmatoryTestingTables20251107093000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'testing_status_enum') THEN
                    CREATE TYPE testing_status_enum AS ENUM (
                        'Not Scheduled',
                        'Scheduled',
                        'In Progress',
                        'Complete',
                        'TBD'
                    );
                END IF;
            END
            $$;
        `);

        await queryRunner.query('DROP TABLE IF EXISTS confirmatory_testing_yearly_tests CASCADE;');
        await queryRunner.query('DROP TABLE IF EXISTS confirmatory_testing_schedules CASCADE;');

        await queryRunner.query(`
            CREATE TABLE confirmatory_testing_schedules (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                product_id uuid NOT NULL,
                product_number varchar(100) NOT NULL,
                product_brand_name varchar(500) NOT NULL,
                din varchar(50),
                npn varchar(50),
                fabricator varchar(500),
                size varchar(100),
                dosage_form varchar(500),
                qty_for_full_test varchar(100),
                is_active boolean NOT NULL DEFAULT true,
                disabled_reason varchar(500),
                created_by varchar(150),
                last_updated_by varchar(150),
                created_at timestamptz NOT NULL DEFAULT now(),
                updated_at timestamptz NOT NULL DEFAULT now(),
                deleted_at timestamptz,
                CONSTRAINT uq_confirmatory_testing_schedules_product_id UNIQUE (product_id),
                CONSTRAINT fk_confirmatory_testing_schedules_product_id
                    FOREIGN KEY (product_id) REFERENCES products(id)
                    ON DELETE CASCADE
            );
        `);

        await queryRunner.query(
            `CREATE INDEX idx_confirmatory_testing_schedules_active ON confirmatory_testing_schedules(is_active);`,
        );

        await queryRunner.query(`
            CREATE TABLE confirmatory_testing_yearly_tests (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                schedule_id uuid NOT NULL,
                year int NOT NULL,
                lot_number varchar(150),
                bulk_lot_number varchar(150),
                testing_status testing_status_enum NOT NULL,
                testing_complete_date timestamptz,
                notes text,
                created_at timestamptz NOT NULL DEFAULT now(),
                updated_at timestamptz NOT NULL DEFAULT now(),
                deleted_at timestamptz,
                CONSTRAINT fk_confirmatory_testing_yearly_tests_schedule_id
                    FOREIGN KEY (schedule_id) REFERENCES confirmatory_testing_schedules(id)
                    ON DELETE CASCADE,
                CONSTRAINT uq_confirmatory_testing_yearly_tests_schedule_year
                    UNIQUE (schedule_id, year)
            );
        `);

        await queryRunner.query(
            `CREATE INDEX idx_confirmatory_testing_yearly_tests_status ON confirmatory_testing_yearly_tests(testing_status);`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            'DROP INDEX IF EXISTS idx_confirmatory_testing_yearly_tests_status;',
        );
        await queryRunner.query(
            'DROP TABLE IF EXISTS confirmatory_testing_yearly_tests;',
        );

        await queryRunner.query(
            'DROP INDEX IF EXISTS idx_confirmatory_testing_schedules_active;',
        );
        await queryRunner.query(
            'DROP TABLE IF EXISTS confirmatory_testing_schedules;',
        );

        await queryRunner.query('DROP TYPE IF EXISTS testing_status_enum;');
    }
}


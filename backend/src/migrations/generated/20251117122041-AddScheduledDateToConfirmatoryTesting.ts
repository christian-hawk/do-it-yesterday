import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddScheduledDateToConfirmatoryTesting20251117122041 implements MigrationInterface {
    name = 'AddScheduledDateToConfirmatoryTesting20251117122041';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE confirmatory_testing_yearly_tests
            ADD COLUMN IF NOT EXISTS scheduled_date timestamptz;
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_confirmatory_testing_yearly_tests_scheduled_date 
            ON confirmatory_testing_yearly_tests(scheduled_date) 
            WHERE scheduled_date IS NOT NULL;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP INDEX IF EXISTS idx_confirmatory_testing_yearly_tests_scheduled_date;
        `);

        await queryRunner.query(`
            ALTER TABLE confirmatory_testing_yearly_tests
            DROP COLUMN IF EXISTS scheduled_date;
        `);
    }
}











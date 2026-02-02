import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateConfirmatoryTestingReminderLog1738454400000 implements MigrationInterface {
    name = 'CreateConfirmatoryTestingReminderLog1738454400000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "confirmatory_testing_reminder_log" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "yearly_test_id" uuid NOT NULL,
                "notification_type" varchar(100) NOT NULL,
                "sent_date" date NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_confirmatory_testing_reminder_log" PRIMARY KEY ("id"),
                CONSTRAINT "UQ_reminder_log_dedup" UNIQUE ("yearly_test_id", "notification_type", "sent_date"),
                CONSTRAINT "FK_reminder_log_yearly_test" FOREIGN KEY ("yearly_test_id")
                    REFERENCES "confirmatory_testing_yearly_tests"("id") ON DELETE CASCADE
            )
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS "IDX_reminder_log_yearly_test_id"
            ON "confirmatory_testing_reminder_log" ("yearly_test_id")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_reminder_log_yearly_test_id"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "confirmatory_testing_reminder_log"`);
    }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddShipmentTimelineFields20260205100000 implements MigrationInterface {
    name = 'AddShipmentTimelineFields20260205100000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE shipments
            ADD COLUMN predicted_release_no_lab DATE NULL,
            ADD COLUMN predicted_release_with_lab DATE NULL,
            ADD COLUMN release_date DATE NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE shipments
            DROP COLUMN IF EXISTS predicted_release_no_lab,
            DROP COLUMN IF EXISTS predicted_release_with_lab,
            DROP COLUMN IF EXISTS release_date
        `);
    }
}

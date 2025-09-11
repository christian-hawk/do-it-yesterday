import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNewTable20250911194905 implements MigrationInterface {
    name = 'addNewTable20250911194905';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add your migration logic here
        // Example:
        await queryRunner.query(`CREATE TABLE "hamza" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" varchar NOT NULL, CONSTRAINT "PK_users" PRIMARY KEY ("id"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Add your rollback logic here
        // Example:
        await queryRunner.query(`DROP TABLE "hamza"`);
    }
}

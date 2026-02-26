import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMahHolderToClientInformationRecords20260204193000 implements MigrationInterface {
    name = 'AddMahHolderToClientInformationRecords20260204193000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            ADD COLUMN IF NOT EXISTS "mah_holder" boolean NULL;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "client_information_records"
            DROP COLUMN IF EXISTS "mah_holder";
        `);
    }
}

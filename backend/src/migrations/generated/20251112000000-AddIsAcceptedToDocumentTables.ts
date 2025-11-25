import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIsAcceptedToDocumentTables20251112000000 implements MigrationInterface {
    name = 'AddIsAcceptedToDocumentTables20251112000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "document_tables"
            ADD COLUMN "is_accepted" boolean DEFAULT false
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "document_tables"
            DROP COLUMN "is_accepted"
        `);
    }
}

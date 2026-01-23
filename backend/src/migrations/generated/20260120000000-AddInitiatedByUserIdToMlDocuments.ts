import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUploadedByToMlDocuments20260120000000 implements MigrationInterface {
    name = 'AddUploadedByToMlDocuments20260120000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE mpd_documents
            ADD COLUMN IF NOT EXISTS uploaded_by uuid
        `);

        await queryRunner.query(`
            ALTER TABLE cir_documents
            ADD COLUMN IF NOT EXISTS uploaded_by uuid
        `);

        await queryRunner.query(`
            ALTER TABLE approved_carrier_documents
            ADD COLUMN IF NOT EXISTS uploaded_by uuid
        `);

        await queryRunner.query(`
            ALTER TABLE finished_product_specification_documents
            ADD COLUMN IF NOT EXISTS uploaded_by uuid
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_mpd_documents_uploaded_by
            ON mpd_documents(uploaded_by)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_cir_documents_uploaded_by
            ON cir_documents(uploaded_by)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_approved_carrier_documents_uploaded_by
            ON approved_carrier_documents(uploaded_by)
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_fps_documents_uploaded_by
            ON finished_product_specification_documents(uploaded_by)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS idx_fps_documents_uploaded_by`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_approved_carrier_documents_uploaded_by`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_cir_documents_uploaded_by`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_mpd_documents_uploaded_by`);

        await queryRunner.query(
            `ALTER TABLE finished_product_specification_documents DROP COLUMN IF EXISTS uploaded_by`,
        );
        await queryRunner.query(`ALTER TABLE approved_carrier_documents DROP COLUMN IF EXISTS uploaded_by`);
        await queryRunner.query(`ALTER TABLE cir_documents DROP COLUMN IF EXISTS uploaded_by`);
        await queryRunner.query(`ALTER TABLE mpd_documents DROP COLUMN IF EXISTS uploaded_by`);
    }
}

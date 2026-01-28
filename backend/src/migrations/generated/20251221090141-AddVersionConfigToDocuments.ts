import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddVersionConfigToDocuments20251221090141 implements MigrationInterface {
    name = 'AddVersionConfigToDocuments20251221090141';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "cir_documents" ADD "version_config" jsonb DEFAULT NULL`);
        await queryRunner.query(`ALTER TABLE "mpd_documents" ADD "version_config" jsonb DEFAULT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "mpd_documents" DROP COLUMN "version_config"`);
        await queryRunner.query(`ALTER TABLE "cir_documents" DROP COLUMN "version_config"`);
    }
}

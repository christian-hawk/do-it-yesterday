import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddUploadedByToMpdDocuments20251215000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumn(
            'mpd_documents',
            new TableColumn({
                name: 'uploaded_by',
                type: 'uuid',
                isNullable: true,
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn('mpd_documents', 'uploaded_by');
    }
}

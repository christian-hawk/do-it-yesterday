import { MigrationInterface, QueryRunner, TableColumn, TableForeignKey } from 'typeorm';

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

        await queryRunner.createForeignKey(
            'mpd_documents',
            new TableForeignKey({
                name: 'fk_mpd_documents_uploaded_by',
                columnNames: ['uploaded_by'],
                referencedColumnNames: ['id'],
                referencedTableName: 'users',
                onDelete: 'SET NULL',
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropForeignKey('mpd_documents', 'fk_mpd_documents_uploaded_by');
        await queryRunner.dropColumn('mpd_documents', 'uploaded_by');
    }
}

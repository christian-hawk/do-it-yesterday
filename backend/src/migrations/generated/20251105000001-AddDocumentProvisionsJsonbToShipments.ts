import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddDocumentProvisionsJsonbToShipments20251105000001 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumn(
            'shipments',
            new TableColumn({
                name: 'document_provisions',
                type: 'jsonb',
                isNullable: true,
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn('shipments', 'document_provisions');
    }
}

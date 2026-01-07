import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddUploadedByToCirDocuments1702225200001 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumn(
            'cir_documents',
            new TableColumn({
                name: 'uploaded_by',
                type: 'uuid',
                isNullable: true,
                comment: 'User ID who uploaded the document',
            }),
        );

        // Add foreign key constraint to users table if it exists
        await queryRunner.query(
            `ALTER TABLE cir_documents 
                ADD CONSTRAINT "FK_cir_documents_uploaded_by" 
                FOREIGN KEY (uploaded_by) 
                REFERENCES users(id) ON DELETE SET NULL`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key if it exists
        await queryRunner.query(
            `ALTER TABLE cir_documents 
                DROP CONSTRAINT IF EXISTS "FK_cir_documents_uploaded_by"`,
        );

        // Drop column
        await queryRunner.dropColumn('cir_documents', 'uploaded_by');
    }
}

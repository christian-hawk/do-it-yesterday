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
        try {
            await queryRunner.query(
                `ALTER TABLE cir_documents 
                 ADD CONSTRAINT fk_cir_documents_uploaded_by 
                 FOREIGN KEY (uploaded_by) 
                 REFERENCES users(id) ON DELETE SET NULL`,
            );
        } catch (error) {
            // Foreign key might not be needed or users table structure might be different
            console.log('Could not add foreign key constraint for uploaded_by:', error.message);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key if it exists
        try {
            await queryRunner.query(
                `ALTER TABLE cir_documents 
                 DROP CONSTRAINT IF EXISTS fk_cir_documents_uploaded_by`,
            );
        } catch (error) {
            // Ignore if constraint doesn't exist
        }

        // Drop column
        await queryRunner.dropColumn('cir_documents', 'uploaded_by');
    }
}

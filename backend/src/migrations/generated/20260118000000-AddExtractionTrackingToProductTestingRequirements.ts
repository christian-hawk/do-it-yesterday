import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddExtractionTrackingToProductTestingRequirements20260118000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add extraction confidence tracking field
        await queryRunner.addColumn(
            'product_testing_requirements',
            new TableColumn({
                name: 'extraction_confidence',
                type: 'decimal',
                precision: 5,
                scale: 4,
                isNullable: true,
                comment: 'ML extraction confidence score (0.0000 to 1.0000)',
            }),
        );

        // Add extraction notes field for any ambiguity or uncertainty
        await queryRunner.addColumn(
            'product_testing_requirements',
            new TableColumn({
                name: 'extraction_notes',
                type: 'text',
                isNullable: true,
                comment: 'Notes about extraction quality, ambiguity, or manual review needed',
            }),
        );

        // Add timestamp for last extraction
        await queryRunner.addColumn(
            'product_testing_requirements',
            new TableColumn({
                name: 'last_extracted_at',
                type: 'timestamp',
                isNullable: true,
                comment: 'Timestamp of last successful specification extraction',
            }),
        );

        // Add field to track which document was used for extraction
        await queryRunner.addColumn(
            'product_testing_requirements',
            new TableColumn({
                name: 'extracted_from_document_id',
                type: 'uuid',
                isNullable: true,
                comment: 'Reference to the finished product specification document used for extraction',
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn('product_testing_requirements', 'extracted_from_document_id');
        await queryRunner.dropColumn('product_testing_requirements', 'last_extracted_at');
        await queryRunner.dropColumn('product_testing_requirements', 'extraction_notes');
        await queryRunner.dropColumn('product_testing_requirements', 'extraction_confidence');
    }
}

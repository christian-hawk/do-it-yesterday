import { MigrationInterface, QueryRunner } from 'typeorm';

export class NormalizePackagingComponentTypes20260305000000 implements MigrationInterface {
    name = 'NormalizePackagingComponentTypes20260305000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            UPDATE packaging_components SET component_type = 'Primary Label – Front'
            WHERE component_type = 'Primary Label' AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE packaging_components SET component_type = 'Secondary Label – Front'
            WHERE component_type = 'Secondary Label' AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE packaging_components SET component_type = 'Other Component'
            WHERE component_type IN ('Carton','Blister','Bottle','Cap','Tube','Vial','Syringe','Ampoule','IFU')
            AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            INSERT INTO specifications (product_id, specification_type, document_number, revision, effective_date, is_master, is_current_version)
            SELECT product_id, 'Master Packaging Document', component_number_code, revision, revision_date, true, is_current_version
            FROM packaging_components
            WHERE component_type = 'Master Packaging Document' AND deleted_at IS NULL
            AND NOT EXISTS (
                SELECT 1 FROM specifications s
                WHERE s.product_id = packaging_components.product_id
                AND s.specification_type = 'Master Packaging Document'
                AND s.document_number = packaging_components.component_number_code
                AND s.deleted_at IS NULL
            )
        `);

        await queryRunner.query(`
            UPDATE packaging_components SET deleted_at = NOW()
            WHERE component_type = 'Master Packaging Document' AND deleted_at IS NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Remove MPD records that were migrated to specifications
        await queryRunner.query(`
            DELETE FROM specifications
            WHERE specification_type = 'Master Packaging Document'
            AND (product_id, document_number) IN (
                SELECT product_id, component_number_code
                FROM packaging_components
                WHERE component_type = 'Master Packaging Document'
            )
        `);

        // Restore soft-deleted MPD records
        await queryRunner.query(`
            UPDATE packaging_components SET deleted_at = NULL
            WHERE component_type = 'Master Packaging Document' AND deleted_at IS NOT NULL
        `);

        await queryRunner.query(`
            UPDATE packaging_components SET component_type = 'Primary Label'
            WHERE component_type = 'Primary Label – Front' AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE packaging_components SET component_type = 'Secondary Label'
            WHERE component_type = 'Secondary Label – Front' AND deleted_at IS NULL
        `);

        // Note: 'Other Component' → original types (Carton, Blister, etc.) is intentionally
        // not reversed. The original type information is lost by design per business decision.
    }
}

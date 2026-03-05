import { MigrationInterface, QueryRunner } from 'typeorm';

export class NormalizeSpecificationTypes20260304000000 implements MigrationInterface {
    name = 'NormalizeSpecificationTypes20260304000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Normalize camelCase UI values to full names
        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'Finished Product Specification'
            WHERE specification_type = 'FinishedProductSpec' AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'Master Formula'
            WHERE specification_type IN ('MasterManufacturingFormula', 'Master Manufacturing Formula')
            AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'Master Packaging Document'
            WHERE specification_type = 'MasterPackagingDocument' AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'Confirmatory Specification'
            WHERE specification_type IN ('Confirmatory Finished Product Specification', 'ConfirmatoryFinishedProductSpec')
            AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'Master Manufacturing Document'
            WHERE specification_type = 'MasterManufacturingDocument' AND deleted_at IS NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Best-effort revert — original records were a mix of camelCase (UI) and
        // full-name (AI import); we revert to the AI-import full names where they
        // existed, and camelCase for the rest.
        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'FinishedProductSpec'
            WHERE specification_type = 'Finished Product Specification' AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'Master Manufacturing Formula'
            WHERE specification_type = 'Master Formula' AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'MasterPackagingDocument'
            WHERE specification_type = 'Master Packaging Document' AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'Confirmatory Finished Product Specification'
            WHERE specification_type = 'Confirmatory Specification' AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'MasterManufacturingDocument'
            WHERE specification_type = 'Master Manufacturing Document' AND deleted_at IS NULL
        `);
    }
}

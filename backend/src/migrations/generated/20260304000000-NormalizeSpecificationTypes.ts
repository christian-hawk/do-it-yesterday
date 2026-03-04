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
        // Revert to original AI-import full names
        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'Master Manufacturing Formula'
            WHERE specification_type = 'Master Formula' AND deleted_at IS NULL
        `);

        await queryRunner.query(`
            UPDATE specifications SET specification_type = 'Confirmatory Finished Product Specification'
            WHERE specification_type = 'Confirmatory Specification' AND deleted_at IS NULL
        `);
    }
}

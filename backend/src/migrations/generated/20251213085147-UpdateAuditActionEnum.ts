import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateAuditActionEnum20251213085147 implements MigrationInterface {
    name = 'UpdateAuditActionEnum20251213085147';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add new audit action values to existing enum
        await queryRunner.query(`
            ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS 'CIR_VERSION_UPDATED';
        `);

        await queryRunner.query(`
            ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS 'PRODUCT_VERSION_UPDATED';
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Note: PostgreSQL does not support removing values from an enum type
        // To rollback, you would need to recreate the enum without these values
        // This is left empty as removing enum values requires recreating the entire enum
        // which would be a breaking change if any data uses these values
        console.log('Warning: Cannot remove enum values in PostgreSQL. Manual intervention required for rollback.');
    }
}

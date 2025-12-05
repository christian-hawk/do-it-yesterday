import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserSignatureAuditActions20251202000001 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add new audit action enum values for user signatures
        await queryRunner.query(`
            ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS 'USER_SIGNATURE_CREATED';
        `);
        
        await queryRunner.query(`
            ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS 'USER_SIGNATURE_ACTIVATED';
        `);
        
        await queryRunner.query(`
            ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS 'USER_SIGNATURE_DELETED';
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Note: PostgreSQL does not support removing enum values directly
        // You would need to recreate the enum type if you need to remove these values
        // For now, we'll leave this empty as removing enum values is complex
        console.log('Removing enum values is not supported in PostgreSQL. Manual intervention required.');
    }
}

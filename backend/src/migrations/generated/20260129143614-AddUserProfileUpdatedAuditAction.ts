import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserProfileUpdatedAuditAction1738161374000 implements MigrationInterface {
    name = 'AddUserProfileUpdatedAuditAction1738161374000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add USER_PROFILE_UPDATED to the audit_action_enum
        await queryRunner.query(`
            ALTER TYPE "audit_action_enum" ADD VALUE IF NOT EXISTS 'USER_PROFILE_UPDATED'
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // PostgreSQL doesn't support removing enum values directly
        // The value will remain in the enum but won't be used if the feature is rolled back
    }
}

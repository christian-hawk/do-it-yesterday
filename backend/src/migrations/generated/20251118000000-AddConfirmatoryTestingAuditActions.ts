import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddConfirmatoryTestingAuditActions20251118000000 implements MigrationInterface {
    name = 'AddConfirmatoryTestingAuditActions20251118000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add new enum values for confirmatory testing yearly test records
        // Note: We check if the value exists first to avoid errors on re-runs
        // PostgreSQL doesn't support IF NOT EXISTS for ALTER TYPE ADD VALUE
        const enumCheck = await queryRunner.query(`
            SELECT EXISTS (
                SELECT 1 FROM pg_enum 
                WHERE enumlabel = 'CONFIRMATORY_TESTING_YEARLY_TEST_CREATED' 
                AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'audit_action_enum')
            ) as exists;
        `);
        
        if (!enumCheck[0]?.exists) {
            await queryRunner.query(`
                ALTER TYPE "audit_action_enum" ADD VALUE 'CONFIRMATORY_TESTING_YEARLY_TEST_CREATED';
            `);
        }

        const enumCheck2 = await queryRunner.query(`
            SELECT EXISTS (
                SELECT 1 FROM pg_enum 
                WHERE enumlabel = 'CONFIRMATORY_TESTING_YEARLY_TEST_UPDATED' 
                AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'audit_action_enum')
            ) as exists;
        `);
        
        if (!enumCheck2[0]?.exists) {
            await queryRunner.query(`
                ALTER TYPE "audit_action_enum" ADD VALUE 'CONFIRMATORY_TESTING_YEARLY_TEST_UPDATED';
            `);
        }

        const enumCheck3 = await queryRunner.query(`
            SELECT EXISTS (
                SELECT 1 FROM pg_enum 
                WHERE enumlabel = 'CONFIRMATORY_TESTING_YEARLY_TEST_DELETED' 
                AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'audit_action_enum')
            ) as exists;
        `);
        
        if (!enumCheck3[0]?.exists) {
            await queryRunner.query(`
                ALTER TYPE "audit_action_enum" ADD VALUE 'CONFIRMATORY_TESTING_YEARLY_TEST_DELETED';
            `);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Note: PostgreSQL does not support removing enum values directly
        // This would require recreating the enum type, which is complex
        // In practice, enum values are rarely removed once added
        // If removal is truly necessary, it would require:
        // 1. Creating a new enum without the values
        // 2. Updating all columns using the enum
        // 3. Dropping the old enum
        // 4. Renaming the new enum
        // This is intentionally left as a no-op for safety
    }
}


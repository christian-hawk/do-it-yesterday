import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuditLogsTable20250929120440 implements MigrationInterface {
    name = 'CreateAuditLogsTable20250929120440';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create audit action enum
        await queryRunner.query(`
            CREATE TYPE "audit_action_enum" AS ENUM (
                'ACCOUNT_CREATED',
                'ACCOUNT_ACTIVATED',
                'ACCOUNT_DEACTIVATED',
                'ACCOUNT_DELETED',
                'LOGIN_FAILED',
                'MFA_FAILED',
                'PASSWORD_RESET_FAILED',
                'DEVICE_VERIFICATION_FAILED',
                'ADMIN_USER_CREATED',
                'ADMIN_USER_UPDATED',
                'ADMIN_USER_DELETED',
                'ADMIN_USER_PASSWORD_RESET',
                'ADMIN_USER_MFA_DISABLED',
                'ADMIN_ROLE_ASSIGNED',
                'ADMIN_ROLE_REVOKED',
                'ADMIN_PERMISSION_GRANTED',
                'ADMIN_PERMISSION_REVOKED',
                'ADMIN_ORG_CREATED',
                'ADMIN_ORG_UPDATED',
                'ADMIN_ORG_DELETED',
                'ADMIN_DATA_EXPORT',
                'ADMIN_DATA_IMPORT',
                'ADMIN_DATA_PURGE',
                'SYSTEM_CONFIG_CHANGED',
                'SYSTEM_MAINTENANCE_MODE'
            )
        `);

        // Create audit actor type enum
        await queryRunner.query(`
            CREATE TYPE "audit_actor_type_enum" AS ENUM (
                'USER',
                'ADMIN',
                'SYSTEM',
                'ANONYMOUS'
            )
        `);

        // Create audit outcome enum
        await queryRunner.query(`
            CREATE TYPE "audit_outcome_enum" AS ENUM (
                'SUCCESS',
                'FAILURE',
                'ERROR'
            )
        `);

        // Create audit_logs table
        await queryRunner.query(`
            CREATE TABLE "audit_logs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "actor_user_id" uuid,
                "actor_type" "audit_actor_type_enum" NOT NULL,
                "subject_type" character varying(100) NOT NULL,
                "subject_id" character varying(255) NOT NULL,
                "action" "audit_action_enum" NOT NULL,
                "outcome" "audit_outcome_enum" NOT NULL,
                "ip_address" character varying(45),
                "user_agent_id" uuid,
                "request_id" character varying(255),
                "correlation_id" character varying(255),
                "details" jsonb,
                CONSTRAINT "PK_audit_logs" PRIMARY KEY ("id")
            )
        `);

        // Create foreign key constraints
        await queryRunner.query(`
            ALTER TABLE "audit_logs" 
            ADD CONSTRAINT "FK_audit_logs_actor_user_id" 
            FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE "audit_logs" 
            ADD CONSTRAINT "FK_audit_logs_user_agent_id" 
            FOREIGN KEY ("user_agent_id") REFERENCES "user_agents"("id") ON DELETE SET NULL
        `);

        // Create indexes for performance
        await queryRunner.query(`CREATE INDEX "IDX_audit_logs_actor_user_id" ON "audit_logs" ("actor_user_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_audit_logs_subject" ON "audit_logs" ("subject_type", "subject_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_audit_logs_action" ON "audit_logs" ("action")`);
        await queryRunner.query(`CREATE INDEX "IDX_audit_logs_created_at" ON "audit_logs" ("created_at")`);
        await queryRunner.query(`CREATE INDEX "IDX_audit_logs_ip_address" ON "audit_logs" ("ip_address")`);

        // Create immutability triggers to prevent updates and deletes
        await queryRunner.query(`
            CREATE OR REPLACE FUNCTION prevent_audit_log_modification()
            RETURNS TRIGGER AS $$
            BEGIN
                RAISE EXCEPTION 'Audit logs are immutable and cannot be modified or deleted' USING ERRCODE = '22023';
                RETURN NULL;
            END;
            $$ LANGUAGE plpgsql;
        `);

        await queryRunner.query(`
            CREATE TRIGGER prevent_audit_log_update
            BEFORE UPDATE ON audit_logs
            FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_modification();
        `);

        await queryRunner.query(`
            CREATE TRIGGER prevent_audit_log_delete
            BEFORE DELETE ON audit_logs
            FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_modification();
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop triggers first
        await queryRunner.query(`DROP TRIGGER IF EXISTS prevent_audit_log_delete ON audit_logs`);
        await queryRunner.query(`DROP TRIGGER IF EXISTS prevent_audit_log_update ON audit_logs`);
        await queryRunner.query(`DROP FUNCTION IF EXISTS prevent_audit_log_modification()`);

        // Drop indexes
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_audit_logs_ip_address"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_audit_logs_created_at"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_audit_logs_action"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_audit_logs_subject"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_audit_logs_actor_user_id"`);

        // Drop foreign key constraints
        await queryRunner.query(`ALTER TABLE "audit_logs" DROP CONSTRAINT IF EXISTS "FK_audit_logs_user_agent_id"`);
        await queryRunner.query(`ALTER TABLE "audit_logs" DROP CONSTRAINT IF EXISTS "FK_audit_logs_actor_user_id"`);

        // Drop table
        await queryRunner.query(`DROP TABLE IF EXISTS "audit_logs"`);

        // Drop enums
        await queryRunner.query(`DROP TYPE IF EXISTS "audit_outcome_enum"`);
        await queryRunner.query(`DROP TYPE IF EXISTS "audit_actor_type_enum"`);
        await queryRunner.query(`DROP TYPE IF EXISTS "audit_action_enum"`);
    }
}

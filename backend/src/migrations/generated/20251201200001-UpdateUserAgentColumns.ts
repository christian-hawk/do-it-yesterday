import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateUserAgentColumns20251201200001 implements MigrationInterface {
    name = 'UpdateUserAgentColumns20251201200001';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Rename user_agent_string to full_user_agent
        await queryRunner.query(`
            ALTER TABLE "user_agents"
            RENAME COLUMN "user_agent_string" TO "full_user_agent"
        `);

        // Drop columns that are no longer used
        await queryRunner.query(`
            ALTER TABLE "user_agents"
            DROP COLUMN IF EXISTS "browser_version"
        `);

        await queryRunner.query(`
            ALTER TABLE "user_agents"
            DROP COLUMN IF EXISTS "os_version"
        `);

        // Add the parsed_user_agent column
        await queryRunner.query(`
            ALTER TABLE "user_agents"
            ADD COLUMN "parsed_user_agent" varchar(255) NOT NULL DEFAULT ''
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert: Remove parsed_user_agent column
        await queryRunner.query(`
            ALTER TABLE "user_agents"
            DROP COLUMN IF EXISTS "parsed_user_agent"
        `);

        // Revert: Add back the version columns
        await queryRunner.query(`
            ALTER TABLE "user_agents"
            ADD COLUMN "os_version" varchar(50)
        `);

        await queryRunner.query(`
            ALTER TABLE "user_agents"
            ADD COLUMN "browser_version" varchar(50)
        `);

        // Revert: Rename full_user_agent back to user_agent_string
        await queryRunner.query(`
            ALTER TABLE "user_agents"
            RENAME COLUMN "full_user_agent" TO "user_agent_string"
        `);
    }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class RefactorUserSignaturesToSinglePerUser20251202000002 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add USER_SIGNATURE_UPDATED enum value
        await queryRunner.query(`
            ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS 'USER_SIGNATURE_UPDATED';
        `);

        // Drop the old unique index on (user_id, version)
        await queryRunner.query(`
            DROP INDEX IF EXISTS "IDX_user_signatures_user_id_version";
        `);

        // Remove is_active column
        await queryRunner.query(`
            ALTER TABLE "user_signatures" DROP COLUMN IF EXISTS "is_active";
        `);

        // Delete duplicate signatures, keeping only the latest version for each user
        await queryRunner.query(`
            DELETE FROM "user_signatures" a
            USING "user_signatures" b
            WHERE a.user_id = b.user_id
            AND a.version < b.version;
        `);

        // Add unique constraint on user_id (only one signature per user)
        // Note: The index is created by TypeORM from the entity definition
        await queryRunner.query(`
            CREATE UNIQUE INDEX IF NOT EXISTS "IDX_user_signatures_user_id" ON "user_signatures" ("user_id");
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop unique constraint on user_id
        await queryRunner.query(`
            DROP INDEX IF EXISTS "IDX_user_signatures_user_id";
        `);

        // Add back is_active column
        await queryRunner.query(`
            ALTER TABLE "user_signatures" ADD COLUMN "is_active" boolean NOT NULL DEFAULT false;
        `);

        // Recreate the unique index on (user_id, version)
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_user_signatures_user_id_version" ON "user_signatures" ("user_id", "version");
        `);

        console.log('Note: USER_SIGNATURE_UPDATED enum value cannot be removed. Manual intervention required if needed.');
    }
}

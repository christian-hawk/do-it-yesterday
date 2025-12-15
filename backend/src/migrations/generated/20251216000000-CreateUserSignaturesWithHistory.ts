import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

/**
 * Consolidated migration for User Signatures with History Tracking
 *
 * This migration creates the complete user signatures system with:
 * - User signatures table with version history
 * - Audit action enum values
 * - Foreign key to users table with current_signature_id
 * - All necessary indexes for performance
 *
 * Replaces the following individual migrations:
 * - 20251202000000-CreateUserSignaturesTable
 * - 20251202000001-AddUserSignatureAuditActions
 * - 20251216000000-RefactorSignaturesToHistoryModel (old)
 * - 20251216000001-AddCurrentSignatureToUsers (old)
 */
export class CreateUserSignaturesWithHistory20251216000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create user_signatures table with history tracking built-in
        await queryRunner.createTable(
            new Table({
                name: 'user_signatures',
                columns: [
                    {
                        name: 'id',
                        type: 'uuid',
                        isPrimary: true,
                        generationStrategy: 'uuid',
                        default: 'uuid_generate_v4()',
                    },
                    {
                        name: 'user_id',
                        type: 'uuid',
                        isNullable: false,
                    },
                    {
                        name: 'version',
                        type: 'integer',
                        isNullable: false,
                    },
                    {
                        name: 'storage_uri',
                        type: 'varchar',
                        length: '500',
                        isNullable: false,
                    },
                    {
                        name: 'original_filename',
                        type: 'varchar',
                        length: '255',
                        isNullable: false,
                    },
                    {
                        name: 'mime_type',
                        type: 'varchar',
                        length: '100',
                        isNullable: false,
                    },
                    {
                        name: 'file_size',
                        type: 'integer',
                        isNullable: false,
                    },
                    {
                        name: 'is_current',
                        type: 'boolean',
                        default: false,
                        isNullable: false,
                    },
                    {
                        name: 'superseded_at',
                        type: 'timestamp',
                        isNullable: true,
                    },
                    {
                        name: 'created_at',
                        type: 'timestamp',
                        default: 'CURRENT_TIMESTAMP',
                        isNullable: false,
                    },
                    {
                        name: 'updated_at',
                        type: 'timestamp',
                        default: 'CURRENT_TIMESTAMP',
                        isNullable: false,
                    },
                ],
            }),
            true,
        );

        // Create unique index on (user_id, version) to ensure version integrity
        await queryRunner.createIndex(
            'user_signatures',
            new TableIndex({
                name: 'IDX_user_signatures_user_id_version',
                columnNames: ['user_id', 'version'],
                isUnique: true,
            }),
        );

        // Create index on is_current for faster queries
        await queryRunner.createIndex(
            'user_signatures',
            new TableIndex({
                name: 'IDX_user_signatures_is_current',
                columnNames: ['is_current'],
            }),
        );

        // Create composite partial index for querying current signature by user
        await queryRunner.query(`
            CREATE INDEX "IDX_user_signatures_user_id_is_current"
            ON "user_signatures" ("user_id", "is_current")
            WHERE "is_current" = true;
        `);

        // Create foreign key to users table
        await queryRunner.createForeignKey(
            'user_signatures',
            new TableForeignKey({
                name: 'FK_user_signatures_user_id',
                columnNames: ['user_id'],
                referencedTableName: 'users',
                referencedColumnNames: ['id'],
                onDelete: 'CASCADE',
            }),
        );

        // Add current_signature_id column to users table
        await queryRunner.query(`
            ALTER TABLE "users"
            ADD COLUMN "current_signature_id" uuid NULL;
        `);

        // Create index on current_signature_id
        await queryRunner.query(`
            CREATE INDEX "IDX_users_current_signature_id"
            ON "users" ("current_signature_id");
        `);

        // Add foreign key constraint from users to user_signatures
        await queryRunner.query(`
            ALTER TABLE "users"
            ADD CONSTRAINT "FK_users_current_signature_id"
            FOREIGN KEY ("current_signature_id")
            REFERENCES "user_signatures"("id")
            ON DELETE SET NULL;
        `);

        // Add audit action enum values
        await queryRunner.query(`
            ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS 'USER_SIGNATURE_CREATED';
        `);

        await queryRunner.query(`
            ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS 'USER_SIGNATURE_UPDATED';
        `);

        await queryRunner.query(`
            ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS 'USER_SIGNATURE_ACTIVATED';
        `);

        await queryRunner.query(`
            ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS 'USER_SIGNATURE_DELETED';
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key from users to user_signatures
        await queryRunner.query(`
            ALTER TABLE "users"
            DROP CONSTRAINT IF EXISTS "FK_users_current_signature_id";
        `);

        // Drop index on users.current_signature_id
        await queryRunner.query(`
            DROP INDEX IF EXISTS "IDX_users_current_signature_id";
        `);

        // Drop current_signature_id column from users
        await queryRunner.query(`
            ALTER TABLE "users"
            DROP COLUMN IF EXISTS "current_signature_id";
        `);

        // Drop foreign key from user_signatures to users
        await queryRunner.dropForeignKey('user_signatures', 'FK_user_signatures_user_id');

        // Drop indexes on user_signatures
        await queryRunner.query(`
            DROP INDEX IF EXISTS "IDX_user_signatures_user_id_is_current";
        `);

        await queryRunner.dropIndex('user_signatures', 'IDX_user_signatures_is_current');
        await queryRunner.dropIndex('user_signatures', 'IDX_user_signatures_user_id_version');

        // Drop user_signatures table
        await queryRunner.dropTable('user_signatures');

        // Note about enum values
        console.log(
            'Note: Audit action enum values (USER_SIGNATURE_*) cannot be automatically removed. ' +
            'Manual intervention required if cleanup is needed.',
        );
    }
}

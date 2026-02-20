import { MigrationInterface, QueryRunner } from 'typeorm';

export class ConsolidateRoles1708286400000 implements MigrationInterface {
    name = 'ConsolidateRoles1708286400000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // 1. Convert column to varchar first to avoid enum validation errors
        await queryRunner.query(
            `ALTER TABLE users ALTER COLUMN role TYPE varchar USING role::varchar`,
        );

        // 2. Convert QCO users → Quality Control Officer
        await queryRunner.query(
            `UPDATE users SET role = 'Quality Control Officer' WHERE role = 'QCO'`,
        );

        // 3. Convert Disposition Consultant users → Auditor (closest read-level match)
        await queryRunner.query(
            `UPDATE users SET role = 'Auditor' WHERE role = 'Disposition Consultant'`,
        );

        // 4. Update shipment_assignees role column
        // Delete rows that would become duplicates after the rename
        await queryRunner.query(
            `DELETE FROM shipment_assignees sa
             WHERE sa.role = 'QCO'
               AND EXISTS (
                   SELECT 1 FROM shipment_assignees sa2
                   WHERE sa2.shipment_id = sa.shipment_id
                     AND sa2.user_id = sa.user_id
                     AND sa2.role = 'Quality Control Officer'
               )`,
        );
        await queryRunner.query(
            `DELETE FROM shipment_assignees sa
             WHERE sa.role = 'Disposition Consultant'
               AND EXISTS (
                   SELECT 1 FROM shipment_assignees sa2
                   WHERE sa2.shipment_id = sa.shipment_id
                     AND sa2.user_id = sa.user_id
                     AND sa2.role = 'Auditor'
               )`,
        );
        await queryRunner.query(
            `UPDATE shipment_assignees SET role = 'Quality Control Officer' WHERE role = 'QCO'`,
        );
        await queryRunner.query(
            `UPDATE shipment_assignees SET role = 'Auditor' WHERE role = 'Disposition Consultant'`,
        );

        // 5. Drop any remaining default that references the enum, then drop it
        await queryRunner.query(`ALTER TABLE users ALTER COLUMN role DROP DEFAULT`);
        await queryRunner.query(`DROP TYPE IF EXISTS "users_role_enum" CASCADE`);

        await queryRunner.query(
            `CREATE TYPE "users_role_enum" AS ENUM('System Administrator', 'Quality Control Officer', 'Auditor')`,
        );

        // 6. Convert column back to enum
        await queryRunner.query(
            `ALTER TABLE users ALTER COLUMN role TYPE "users_role_enum" USING role::"users_role_enum"`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert to varchar to allow old values
        await queryRunner.query(
            `ALTER TABLE users ALTER COLUMN role TYPE varchar USING role::varchar`,
        );

        // Drop new enum
        await queryRunner.query(`DROP TYPE IF EXISTS "users_role_enum"`);

        // Recreate old enum with all values
        await queryRunner.query(
            `CREATE TYPE "users_role_enum" AS ENUM('System Administrator', 'Quality Control Officer', 'Disposition Consultant', 'Auditor', 'QCO')`,
        );

        // Convert column back to enum
        await queryRunner.query(
            `ALTER TABLE users ALTER COLUMN role TYPE "users_role_enum" USING role::"users_role_enum"`,
        );
    }
}

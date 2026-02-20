import { MigrationInterface, QueryRunner } from 'typeorm';

export class ConsolidateRoles1708286400000 implements MigrationInterface {
    name = 'ConsolidateRoles1708286400000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // 1. Convert QCO users → Quality Control Officer
        await queryRunner.query(
            `UPDATE users SET role = 'Quality Control Officer' WHERE role = 'QCO'`,
        );

        // 2. Convert Disposition Consultant users → Auditor (closest read-level match)
        await queryRunner.query(
            `UPDATE users SET role = 'Auditor' WHERE role = 'Disposition Consultant'`,
        );

        // 3. Update shipment_assignees role column
        await queryRunner.query(
            `UPDATE shipment_assignees SET role = 'Quality Control Officer' WHERE role = 'QCO'`,
        );
        await queryRunner.query(
            `UPDATE shipment_assignees SET role = 'Auditor' WHERE role = 'Disposition Consultant'`,
        );

        // 4. Recreate the PG enum with only the 3 valid roles
        // First change column to varchar temporarily
        await queryRunner.query(
            `ALTER TABLE users ALTER COLUMN role TYPE varchar USING role::varchar`,
        );

        // Drop old enum type if it exists
        await queryRunner.query(`DROP TYPE IF EXISTS "users_role_enum"`);

        // Create new enum with only 3 roles
        await queryRunner.query(
            `CREATE TYPE "users_role_enum" AS ENUM('System Administrator', 'Quality Control Officer', 'Auditor')`,
        );

        // Convert column back to enum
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

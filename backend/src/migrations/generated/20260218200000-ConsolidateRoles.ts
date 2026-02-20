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

        // 4. Update shipment_assignees role column (varchar, no enum issue)
        await queryRunner.query(
            `UPDATE shipment_assignees SET role = 'Quality Control Officer' WHERE role = 'QCO'`,
        );
        await queryRunner.query(
            `UPDATE shipment_assignees SET role = 'Auditor' WHERE role = 'Disposition Consultant'`,
        );

        // 5. Drop old enum type and recreate with only the 3 valid roles
        await queryRunner.query(`DROP TYPE IF EXISTS "users_role_enum"`);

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

import { MigrationInterface, QueryRunner } from 'typeorm';

export class MigrateUserRoleEnum20250916085528 implements MigrationInterface {
    name = 'MigrateUserRoleEnum20250916085528';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Step 0: Drop the old default value
        await queryRunner.query('ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT;');

        // Check if the enum type exists
        const enumExists = await queryRunner.query(
            `SELECT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'users_role_enum')`,
        );

        if (enumExists[0].exists) {
            // 1. Rename the old enum type to a temporary name
            await queryRunner.query('ALTER TYPE "users_role_enum" RENAME TO "old_users_role_enum";');

            // 2. Create the new enum type with the desired values
            await queryRunner.query(
                "CREATE TYPE \"users_role_enum\" AS ENUM('System Administrator', 'Quality Control Officer', 'Disposition Consultant', 'Auditor');",
            );

            // 3. Update the 'role' column to use the new enum type
            await queryRunner.query(
                'ALTER TABLE "users" ALTER COLUMN "role" TYPE "users_role_enum" USING ' +
                    'CASE "role"::text ' +
                    "WHEN 'User' THEN 'Auditor'::\"users_role_enum\" " +
                    "WHEN 'Admin' THEN 'System Administrator'::\"users_role_enum\" " +
                    'ELSE "role"::text::"users_role_enum" ' +
                    'END;',
            );

            // 4. Drop the old enum type
            await queryRunner.query('DROP TYPE "old_users_role_enum";');
        } else {
            // Enum doesn't exist, create it directly and convert the varchar column
            await queryRunner.query(
                "CREATE TYPE \"users_role_enum\" AS ENUM('System Administrator', 'Quality Control Officer', 'Disposition Consultant', 'Auditor');",
            );

            // Convert the varchar column to use the enum
            await queryRunner.query(
                'ALTER TABLE "users" ALTER COLUMN "role" TYPE "users_role_enum" USING ' +
                    'CASE "role"::text ' +
                    "WHEN 'USER' THEN 'Auditor'::\"users_role_enum\" " +
                    "WHEN 'ADMIN' THEN 'System Administrator'::\"users_role_enum\" " +
                    "WHEN 'User' THEN 'Auditor'::\"users_role_enum\" " +
                    "WHEN 'Admin' THEN 'System Administrator'::\"users_role_enum\" " +
                    'ELSE "role"::text::"users_role_enum" ' +
                    'END;',
            );
        }

        // Step 5: Add the new default value
        await queryRunner.query('ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT \'Auditor\'::"users_role_enum";');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert the changes in the down method if needed.
        // This is the reverse of the 'up' method.
        // Drop the new default value
        await queryRunner.query('ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT;');

        await queryRunner.query('ALTER TYPE "users_role_enum" RENAME TO "old_users_role_enum";');

        await queryRunner.query("CREATE TYPE \"users_role_enum\" AS ENUM('User', 'Admin');");

        await queryRunner.query(
            'ALTER TABLE "users" ALTER COLUMN "role" TYPE "users_role_enum" USING ' +
            'CASE "role"::text ' +
            "WHEN 'Auditor' THEN 'User'::\"users_role_enum\" " +
            "WHEN 'System Administrator' THEN 'Admin'::\"users_role_enum\" " +
            "WHEN 'Quality Control Officer' THEN 'User'::\"users_role_enum\" " +
            "WHEN 'Disposition Consultant' THEN 'User'::\"users_role_enum\" " +
            'ELSE "role"::text::"users_role_enum" ' +
            'END;',
        );

        await queryRunner.query('DROP TYPE "old_users_role_enum";');

        // Add the old default value
        await queryRunner.query('ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT \'User\'::"users_role_enum";');
    }
}
import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateOrganizationTypeEnum20260216192227 implements MigrationInterface {
    name = 'UpdateOrganizationTypeEnum20260216192227';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // PostgreSQL does not allow using newly added enum values in the same
        // transaction where they were added. To work around this, we:
        // 1. Convert columns to varchar
        // 2. Migrate data
        // 3. Rebuild the enum with all values
        // 4. Convert columns back to the new enum

        // Step 1: Convert enum columns to varchar
        await queryRunner.query(`
            ALTER TABLE organizations
            ALTER COLUMN organization_type TYPE varchar
            USING organization_type::text
        `);
        await queryRunner.query(`
            ALTER TABLE product_organization_roles
            ALTER COLUMN role_type TYPE varchar
            USING role_type::text
        `);

        // Step 2: Migrate data
        const mappings: [string, string][] = [
            ['FABRICATOR', 'FABRICATOR_MANUFACTURER'],
            ['MANUFACTURER', 'FABRICATOR_MANUFACTURER'],
            ['API_SITE', 'API_SUPPLIER'],
            ['TESTER', 'TESTER_RELEASE'],
            ['PACKAGER_LABELER', 'PRIMARY_PACKAGER'],
            ['THIRD_PARTY_LOGISTICS', 'THREE_PL'],
            ['LABELLER', 'PRIMARY_LABELER'],
            ['SUPPLIER', 'DISTRIBUTOR'],
        ];

        for (const [oldVal, newVal] of mappings) {
            await queryRunner.query(`
                UPDATE organizations SET organization_type = '${newVal}' WHERE organization_type = '${oldVal}'
            `);
            await queryRunner.query(`
                UPDATE product_organization_roles SET role_type = '${newVal}' WHERE role_type = '${oldVal}'
            `);
        }

        // Step 3: Drop old enum and recreate with all values
        await queryRunner.query(`DROP TYPE IF EXISTS organization_type_enum`);

        // Collect all distinct values currently in use plus the new values
        const allValues = await queryRunner.query(`
            SELECT DISTINCT val FROM (
                SELECT organization_type AS val FROM organizations WHERE organization_type IS NOT NULL
                UNION
                SELECT role_type AS val FROM product_organization_roles WHERE role_type IS NOT NULL
            ) combined
        `);
        const existingValues: string[] = allValues.map((r: any) => r.val);

        // New values that must exist in the enum
        const requiredValues = [
            'FABRICATOR_MANUFACTURER',
            'THREE_PL',
            'API_SUPPLIER',
            'PRIMARY_LABELER',
            'SECONDARY_LABELER',
            'TESTER_RELEASE',
            'TESTER_RELEASE_MICRO',
            'TESTER_FULL_TEST',
            'TESTER_CONFIRMATORY',
            'TESTER_ID',
            'TESTER_STABILITY',
            // Keep existing values that are still in use
            'PRIMARY_PACKAGER',
            'SECONDARY_PACKAGER',
            'DISTRIBUTOR',
            'IMPORTER',
            'MAH',
            'CLIENT',
            'WHOLESALER',
        ];

        const enumValues = [...new Set([...existingValues, ...requiredValues])];
        const enumValuesStr = enumValues.map((v) => `'${v}'`).join(', ');

        await queryRunner.query(`CREATE TYPE organization_type_enum AS ENUM (${enumValuesStr})`);

        // Step 4: Convert columns back to enum
        await queryRunner.query(`
            ALTER TABLE organizations
            ALTER COLUMN organization_type TYPE organization_type_enum
            USING organization_type::organization_type_enum
        `);
        await queryRunner.query(`
            ALTER TABLE product_organization_roles
            ALTER COLUMN role_type TYPE organization_type_enum
            USING role_type::organization_type_enum
        `);
    }

    public async down(_queryRunner: QueryRunner): Promise<void> {
        // No-op: Reverting enum changes and data migrations is not safe.
    }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateOrganizationTypeEnum20260216192227 implements MigrationInterface {
    name = 'UpdateOrganizationTypeEnum20260216192227';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // New enum values to add
        const newValues = [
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
        ];

        // Add each new value to organization_type_enum
        for (const value of newValues) {
            await queryRunner.query(`
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'organization_type_enum') THEN
                        BEGIN
                            EXECUTE 'ALTER TYPE organization_type_enum ADD VALUE ''${value}''';
                        EXCEPTION
                            WHEN duplicate_object THEN NULL;
                        END;
                    END IF;
                END
                $$;
            `);
        }

        // Migrate existing data from old enum values to new ones
        // FABRICATOR → FABRICATOR_MANUFACTURER
        await queryRunner.query(`
            UPDATE organizations
            SET organization_type = 'FABRICATOR_MANUFACTURER'
            WHERE organization_type = 'FABRICATOR'
        `);

        await queryRunner.query(`
            UPDATE product_organization_roles
            SET role_type = 'FABRICATOR_MANUFACTURER'
            WHERE role_type = 'FABRICATOR'
        `);

        // Migrate existing data from old enum values to new ones
        // MANUFACTURER → FABRICATOR_MANUFACTURER
        await queryRunner.query(`
            UPDATE organizations
            SET organization_type = 'FABRICATOR_MANUFACTURER'
            WHERE organization_type = 'MANUFACTURER'
        `);

        await queryRunner.query(`
            UPDATE product_organization_roles
            SET role_type = 'FABRICATOR_MANUFACTURER'
            WHERE role_type = 'MANUFACTURER'
        `);

        // API_SITE → API_SUPPLIER
        await queryRunner.query(`
            UPDATE organizations
            SET organization_type = 'API_SUPPLIER'
            WHERE organization_type = 'API_SITE'
        `);

        await queryRunner.query(`
            UPDATE product_organization_roles
            SET role_type = 'API_SUPPLIER'
            WHERE role_type = 'API_SITE'
        `);

        // Remove TESTER references
        await queryRunner.query(`
            UPDATE organizations
            SET organization_type = 'TESTER_RELEASE'
            WHERE organization_type = 'TESTER'
        `);

        await queryRunner.query(`
            UPDATE product_organization_roles
            SET role_type = 'TESTER_RELEASE'
            WHERE role_type = 'TESTER'
        `);

        // Remove PACKAGER_LABELER references
        await queryRunner.query(`
            UPDATE organizations
            SET organization_type = 'PRIMARY_PACKAGER'
            WHERE organization_type = 'PACKAGER_LABELER'
        `);

        await queryRunner.query(`
            UPDATE product_organization_roles
            SET role_type = 'PRIMARY_PACKAGER'
            WHERE role_type = 'PACKAGER_LABELER'
        `);
    
    // THIRD_PARTY_LOGISTICS → 3PL
        await queryRunner.query(`
            UPDATE organizations
            SET organization_type = 'THREE_PL'
            WHERE organization_type = 'THIRD_PARTY_LOGISTICS'
        `);

        await queryRunner.query(`
            UPDATE product_organization_roles
            SET role_type = 'THREE_PL'
            WHERE role_type = 'THIRD_PARTY_LOGISTICS'
        `);
    
    // LABELLER → PRIMARY_LABELER
        await queryRunner.query(`
            UPDATE organizations
            SET organization_type = 'PRIMARY_LABELER'
            WHERE organization_type = 'LABELLER'
        `);

        await queryRunner.query(`
            UPDATE product_organization_roles
            SET role_type = 'PRIMARY_LABELER'
            WHERE role_type = 'LABELLER'
        `);

    // SUPPLIER → DISTRIBUTOR
        await queryRunner.query(`
            UPDATE organizations
            SET organization_type = 'DISTRIBUTOR'
            WHERE organization_type = 'SUPPLIER'
        `);

        await queryRunner.query(`
            UPDATE product_organization_roles
            SET role_type = 'DISTRIBUTOR'
            WHERE role_type = 'SUPPLIER'
        `);

    }

    public async down(_queryRunner: QueryRunner): Promise<void> {
        // No-op: PostgreSQL enum values cannot be removed safely.
        // Removing enum values could break existing data references.
    }
}

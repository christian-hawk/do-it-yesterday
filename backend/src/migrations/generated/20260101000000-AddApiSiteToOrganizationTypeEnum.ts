import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddApiSiteToOrganizationTypeEnum20260101000000 implements MigrationInterface {
    name = 'AddApiSiteToOrganizationTypeEnum20260101000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'organization_type_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE organization_type_enum ADD VALUE ''API_SITE''';
                    EXCEPTION
                        WHEN duplicate_object THEN NULL;
                    END;
                END IF;
            END
            $$;
        `);

        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'organizations_organization_type_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE organizations_organization_type_enum ADD VALUE ''API_SITE''';
                    EXCEPTION
                        WHEN duplicate_object THEN NULL;
                    END;
                END IF;
            END
            $$;
        `);

        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'product_organization_roles_role_type_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE product_organization_roles_role_type_enum ADD VALUE ''API_SITE''';
                    EXCEPTION
                        WHEN duplicate_object THEN NULL;
                    END;
                END IF;
            END
            $$;
        `);

        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'products_organization_type_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE products_organization_type_enum ADD VALUE ''API_SITE''';
                    EXCEPTION
                        WHEN duplicate_object THEN NULL;
                    END;
                END IF;
            END
            $$;
        `);
    }

    public async down(_queryRunner: QueryRunner): Promise<void> {
        // No-op: Postgres enum values cannot be removed safely.
    }
}

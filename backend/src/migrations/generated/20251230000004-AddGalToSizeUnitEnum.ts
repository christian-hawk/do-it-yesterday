import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGalToSizeUnitEnum20251230000004 implements MigrationInterface {
    name = 'AddGalToSizeUnitEnum20251230000004';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'size_unit_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE size_unit_enum ADD VALUE ''GAL''';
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
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'products_size_unit_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE products_size_unit_enum ADD VALUE ''GAL''';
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

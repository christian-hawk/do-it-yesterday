import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWarehouseToEntityTypeEnum20260112000000 implements MigrationInterface {
    name = 'AddWarehouseToEntityTypeEnum20260112000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'entity_type_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE entity_type_enum ADD VALUE ''WAREHOUSE''';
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
                IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'entity_type_enum') THEN
                    BEGIN
                        EXECUTE 'ALTER TYPE entity_type_enum ADD VALUE ''CLIENT_QUALITY_MANUAL''';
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

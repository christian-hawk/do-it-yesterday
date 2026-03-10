import { MigrationInterface, QueryRunner } from 'typeorm';

export class ConvertDiscontinuationStatusToProductStatus20260310000000 implements MigrationInterface {
    name = 'ConvertDiscontinuationStatusToProductStatus20260310000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS discontinuation_status_text varchar(50)`);

        await queryRunner.query(`
            UPDATE products SET discontinuation_status_text =
                CASE discontinuation_status::text
                    WHEN 'ACTIVE' THEN 'ACTIVE'
                    WHEN 'DISCONTINUED' THEN 'DISCONTINUED'
                    WHEN 'ON_HOLD' THEN 'ON_HOLD'
                    WHEN 'DISCONTINUED_RECALL' THEN 'DISCONTINUED'
                    WHEN 'UNDER_REVIEW' THEN 'ON_HOLD'
                    WHEN 'PENDING_DISCONTINUATION' THEN 'ON_HOLD'
                    WHEN 'TEMPORARILY_UNAVAILABLE' THEN 'ON_HOLD'
                    WHEN 'OTHER' THEN 'ON_HOLD'
                    ELSE 'ACTIVE'
                END
            WHERE discontinuation_status IS NOT NULL
        `);

        await queryRunner.query(`
            UPDATE products SET discontinuation_status_text = 'ACTIVE'
            WHERE discontinuation_status IS NULL
        `);

        await queryRunner.query(`ALTER TABLE products DROP COLUMN IF EXISTS discontinuation_status`);

        await queryRunner.query(`ALTER TABLE products RENAME COLUMN discontinuation_status_text TO discontinuation_status`);

        await queryRunner.query(`ALTER TABLE products ALTER COLUMN discontinuation_status SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE products ALTER COLUMN discontinuation_status SET DEFAULT 'ACTIVE'`);

        await queryRunner.query(`DROP TYPE IF EXISTS discontinuation_status_enum`);

        await queryRunner.query(`
            UPDATE products SET discontinuation_notes =
                CASE
                    WHEN discontinuation_notes IS NOT NULL AND current_status_notes IS NOT NULL
                        THEN current_status_notes || E'\n' || discontinuation_notes
                    WHEN current_status_notes IS NOT NULL
                        THEN current_status_notes
                    ELSE discontinuation_notes
                END
        `);

        await queryRunner.query(`ALTER TABLE products DROP COLUMN IF EXISTS current_status_notes`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE products ADD COLUMN current_status_notes text`);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE "discontinuation_status_enum" AS ENUM(
                    'DISCONTINUED',
                    'DISCONTINUED_RECALL',
                    'ACTIVE',
                    'ON_HOLD',
                    'UNDER_REVIEW',
                    'PENDING_DISCONTINUATION',
                    'TEMPORARILY_UNAVAILABLE',
                    'OTHER'
                );
            EXCEPTION WHEN duplicate_object THEN null; END $$;
        `);

        await queryRunner.query(`ALTER TABLE products RENAME COLUMN discontinuation_status TO discontinuation_status_backup`);

        await queryRunner.query(`ALTER TABLE products ADD COLUMN discontinuation_status discontinuation_status_enum`);

        await queryRunner.query(`
            UPDATE products SET discontinuation_status =
                CASE
                    WHEN discontinuation_status_backup IN ('ACTIVE', 'DISCONTINUED', 'ON_HOLD')
                    THEN discontinuation_status_backup::discontinuation_status_enum
                    ELSE NULL
                END
        `);

        await queryRunner.query(`ALTER TABLE products DROP COLUMN IF EXISTS discontinuation_status_backup`);
    }
}

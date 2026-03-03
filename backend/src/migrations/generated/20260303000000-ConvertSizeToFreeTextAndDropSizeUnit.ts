import { MigrationInterface, QueryRunner } from 'typeorm';

export class ConvertSizeToFreeTextAndDropSizeUnit20260303000000 implements MigrationInterface {
    name = 'ConvertSizeToFreeTextAndDropSizeUnit20260303000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Step 1: Add temporary text column
        await queryRunner.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS size_text varchar(255)`);

        // Step 2: Migrate data — concatenate size + human-readable size_unit
        await queryRunner.query(`
            UPDATE products SET size_text =
                CASE
                    WHEN size IS NOT NULL AND size_unit IS NOT NULL THEN
                        CAST(size AS text) || ' ' ||
                        CASE size_unit::text
                            WHEN 'ML' THEN 'mL'
                            WHEN 'L' THEN 'L'
                            WHEN 'GAL' THEN 'gal'
                            WHEN 'G' THEN 'g'
                            WHEN 'KG' THEN 'kg'
                            WHEN 'MG' THEN 'mg'
                            WHEN 'CT' THEN 'ct'
                            WHEN 'UNITS' THEN 'units'
                            WHEN 'PIECES' THEN 'pieces'
                            WHEN 'TABLETS' THEN 'tablets'
                            WHEN 'CAPSULES' THEN 'capsules'
                            WHEN 'BOTTLES' THEN 'bottles'
                            WHEN 'VIALS' THEN 'vials'
                            WHEN 'AMPOULES' THEN 'ampoules'
                            WHEN 'SACHETS' THEN 'sachets'
                            WHEN 'TUBES' THEN 'tubes'
                            WHEN 'BOXES' THEN 'boxes'
                            WHEN 'PACKS' THEN 'packs'
                            WHEN 'OTHER' THEN 'other'
                            ELSE LOWER(size_unit::text)
                        END
                    WHEN size IS NOT NULL AND size_unit IS NULL THEN
                        CAST(size AS text)
                    WHEN size IS NULL AND size_unit IS NOT NULL THEN
                        CASE size_unit::text
                            WHEN 'ML' THEN 'mL'
                            WHEN 'L' THEN 'L'
                            WHEN 'GAL' THEN 'gal'
                            WHEN 'G' THEN 'g'
                            WHEN 'KG' THEN 'kg'
                            WHEN 'MG' THEN 'mg'
                            WHEN 'CT' THEN 'ct'
                            WHEN 'UNITS' THEN 'units'
                            WHEN 'PIECES' THEN 'pieces'
                            WHEN 'TABLETS' THEN 'tablets'
                            WHEN 'CAPSULES' THEN 'capsules'
                            WHEN 'BOTTLES' THEN 'bottles'
                            WHEN 'VIALS' THEN 'vials'
                            WHEN 'AMPOULES' THEN 'ampoules'
                            WHEN 'SACHETS' THEN 'sachets'
                            WHEN 'TUBES' THEN 'tubes'
                            WHEN 'BOXES' THEN 'boxes'
                            WHEN 'PACKS' THEN 'packs'
                            WHEN 'OTHER' THEN 'other'
                            ELSE LOWER(size_unit::text)
                        END
                    ELSE NULL
                END
        `);

        // Step 3: Drop the old integer size column
        await queryRunner.query(`ALTER TABLE products DROP COLUMN IF EXISTS size`);

        // Step 4: Drop the size_unit enum column
        await queryRunner.query(`ALTER TABLE products DROP COLUMN IF EXISTS size_unit`);

        // Step 5: Rename size_text to size
        await queryRunner.query(`ALTER TABLE products RENAME COLUMN size_text TO size`);

        // Step 6: Drop the enum types
        await queryRunner.query(`DROP TYPE IF EXISTS products_size_unit_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS size_unit_enum`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Recreate enum type
        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE "size_unit_enum" AS ENUM(
                    'ML', 'L', 'GAL', 'G', 'KG', 'MG', 'CT', 'UNITS', 'PIECES',
                    'TABLETS', 'CAPSULES', 'BOTTLES', 'VIALS', 'AMPOULES', 'SACHETS',
                    'TUBES', 'BOXES', 'PACKS', 'OTHER'
                );
            EXCEPTION WHEN duplicate_object THEN null; END $$;
        `);

        // Add size_unit column back
        await queryRunner.query(`ALTER TABLE products ADD COLUMN size_unit size_unit_enum`);

        // Rename current varchar size to size_backup, add integer size
        await queryRunner.query(`ALTER TABLE products RENAME COLUMN size TO size_backup`);
        await queryRunner.query(`ALTER TABLE products ADD COLUMN size integer`);

        // Best-effort reverse: extract leading number from free text
        await queryRunner.query(`
            UPDATE products SET size =
                CASE
                    WHEN size_backup ~ '^\\d+' THEN CAST(SUBSTRING(size_backup FROM '^\\d+') AS integer)
                    ELSE NULL
                END
        `);

        // Drop backup column
        await queryRunner.query(`ALTER TABLE products DROP COLUMN IF EXISTS size_backup`);
    }
}

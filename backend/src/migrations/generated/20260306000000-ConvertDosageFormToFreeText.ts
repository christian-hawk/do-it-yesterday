import { MigrationInterface, QueryRunner } from 'typeorm';

export class ConvertDosageFormToFreeText20260306000000 implements MigrationInterface {
    name = 'ConvertDosageFormToFreeText20260306000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS dosage_form_text varchar(30)`);

        await queryRunner.query(`UPDATE products SET dosage_form_text = dosage_form::text WHERE dosage_form IS NOT NULL`);

        await queryRunner.query(`ALTER TABLE products DROP COLUMN IF EXISTS dosage_form`);

        await queryRunner.query(`ALTER TABLE products RENAME COLUMN dosage_form_text TO dosage_form`);

        await queryRunner.query(`DROP TYPE IF EXISTS dosage_form_enum`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE "dosage_form_enum" AS ENUM(
                    'LIQUID', 'TABLET', 'CAPLETS', 'GEL', 'PILL', 'CAPSULE',
                    'CREAM', 'OINTMENT', 'LOTION', 'SOLUTION', 'SUSPENSION',
                    'POWDER', 'SPRAY', 'DROPS', 'PATCH', 'INHALER',
                    'INJECTION', 'SUPPOSITORY', 'OTHER'
                );
            EXCEPTION WHEN duplicate_object THEN null; END $$;
        `);

        await queryRunner.query(`ALTER TABLE products RENAME COLUMN dosage_form TO dosage_form_backup`);

        await queryRunner.query(`ALTER TABLE products ADD COLUMN dosage_form dosage_form_enum`);

        await queryRunner.query(`
            UPDATE products SET dosage_form =
                CASE
                    WHEN dosage_form_backup IN ('LIQUID', 'TABLET', 'CAPLETS', 'GEL', 'PILL', 'CAPSULE',
                        'CREAM', 'OINTMENT', 'LOTION', 'SOLUTION', 'SUSPENSION',
                        'POWDER', 'SPRAY', 'DROPS', 'PATCH', 'INHALER',
                        'INJECTION', 'SUPPOSITORY', 'OTHER')
                    THEN dosage_form_backup::dosage_form_enum
                    ELSE 'OTHER'::dosage_form_enum
                END
            WHERE dosage_form_backup IS NOT NULL
        `);

        await queryRunner.query(`ALTER TABLE products DROP COLUMN IF EXISTS dosage_form_backup`);
    }
}

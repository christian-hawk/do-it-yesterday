import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateShipmentActivityStepsAndUploadedBy20251222221000 implements MigrationInterface {
    name = 'CreateShipmentActivityStepsAndUploadedBy20251222221000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE shipment_documents ADD COLUMN IF NOT EXISTS uploaded_by uuid`);

        await queryRunner.query(`DO $$ BEGIN
            IF NOT EXISTS (
                SELECT 1
                FROM information_schema.table_constraints tc
                WHERE tc.constraint_type = 'FOREIGN KEY'
                  AND tc.table_name = 'shipment_documents'
                  AND tc.constraint_name = 'fk_shipment_documents_uploaded_by_users'
            ) THEN
                ALTER TABLE shipment_documents
                ADD CONSTRAINT fk_shipment_documents_uploaded_by_users
                FOREIGN KEY (uploaded_by)
                REFERENCES users(id)
                ON DELETE SET NULL;
            END IF;
        END $$;`);

        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_shipment_documents_uploaded_by ON shipment_documents(uploaded_by)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS idx_shipment_documents_uploaded_by`);
        await queryRunner.query(`ALTER TABLE shipment_documents DROP CONSTRAINT IF EXISTS fk_shipment_documents_uploaded_by_users`);
        await queryRunner.query(`ALTER TABLE shipment_documents DROP COLUMN IF EXISTS uploaded_by`);
    }

}

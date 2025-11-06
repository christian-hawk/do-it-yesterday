import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Make client_information_record_id nullable in cir_documents table
 * 
 * This allows documents to be created before the client record exists.
 * The client record will be created during ML callback processing and linked to the document.
 * 
 * Note: This migration is safe to run even if the previous migration has already been executed.
 */
export class MakeCirDocumentsClientRecordIdNullable20250122000001 implements MigrationInterface {
    name = 'MakeCirDocumentsClientRecordIdNullable20250122000001';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Check if the table exists
        const tableExists = await queryRunner.query(`
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name = 'cir_documents'
            )
        `);

        if (tableExists[0]?.exists) {
            // Make the column nullable
            await queryRunner.query(`
                ALTER TABLE cir_documents 
                ALTER COLUMN client_information_record_id DROP NOT NULL
            `);

            // Column updated successfully
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Check if the table exists
        const tableExists = await queryRunner.query(`
            SELECT EXISTS (
                SELECT FROM information_schema.tables
                WHERE table_schema = 'public'
                AND table_name = 'cir_documents'
            )
        `);

        if (tableExists[0]?.exists) {
            // Check if there are any NULL values
            const nullCount = await queryRunner.query(`
                SELECT COUNT(*) as count
                FROM cir_documents
                WHERE client_information_record_id IS NULL
            `);

            if (nullCount[0]?.count > 0) {
                throw new Error(
                    `Cannot rollback migration: Found ${nullCount[0].count} cir_documents with NULL client_information_record_id. ` +
                    'Please manually update or remove these records before rolling back this migration.'
                );
            }

            // Make the column NOT NULL again
            await queryRunner.query(`
                ALTER TABLE cir_documents
                ALTER COLUMN client_information_record_id SET NOT NULL
            `);
        }
    }
}


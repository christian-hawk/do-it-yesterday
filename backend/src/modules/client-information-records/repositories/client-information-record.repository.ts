import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ClientInformationRecordEntity } from '../entities';

@Injectable()
export class ClientInformationRecordRepository
    extends BaseRepository<ClientInformationRecordEntity>
    implements OnModuleInit
{
    protected entityAlias = 'clientInformationRecord';
    protected allowedIncludeKeys: ReadonlyArray<keyof ClientInformationRecordEntity> = [];

    constructor(
        @InjectRepository(ClientInformationRecordEntity) repository: Repository<ClientInformationRecordEntity>,
        private dataSource: DataSource,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    /**
     * Initialize custom database constraints when the module starts
     */
    async onModuleInit() {
        await this.setupDocumentNumberUniqueConstraint();
    }

    /**
     * Sets up a custom unique constraint for documentNumber + clientName combination that respects soft deletes
     */
    async setupDocumentNumberUniqueConstraint() {
        // Use an advisory lock to avoid concurrent DDL causing catalog update conflicts
        // Lock key is derived from a stable hash of a descriptive string
        const lockKeyQuery = `SELECT pg_advisory_lock(hashtext('client_information_records_unique_docnum_setup'))`;
        const unlockKeyQuery = `SELECT pg_advisory_unlock(hashtext('client_information_records_unique_docnum_setup'))`;

        await this.dataSource.query('BEGIN');
        try {
            await this.dataSource.query(lockKeyQuery);

            // Drop the existing unique constraint if it exists (idempotent)
            await this.dataSource.query(`
                ALTER TABLE client_information_records
                DROP CONSTRAINT IF EXISTS UQ_active_document_number;
            `);

            // Create function to check uniqueness on document_number + client_name excluding deleted records
            await this.dataSource.query(`
                CREATE OR REPLACE FUNCTION check_document_number_unique()
                RETURNS TRIGGER AS $$
                BEGIN
                    IF EXISTS (
                        SELECT 1 FROM client_information_records
                        WHERE document_number = NEW.document_number
                        AND client_name = NEW.client_name
                        AND deleted_at IS NULL
                        AND id != NEW.id
                    ) THEN
                        RAISE EXCEPTION 'Document number % with client name % already exists', NEW.document_number, NEW.client_name;
                    END IF;
                    RETURN NEW;
                END;
                $$ LANGUAGE plpgsql;
            `);

            // Recreate trigger in an idempotent way
            await this.dataSource.query(`
                DO $$
                BEGIN
                    -- Drop trigger if it exists to ensure desired definition
                    IF EXISTS (
                        SELECT 1 FROM pg_trigger t
                        JOIN pg_class c ON c.oid = t.tgrelid
                        WHERE t.tgname = 'enforce_document_number_unique'
                        AND c.relname = 'client_information_records'
                    ) THEN
                        EXECUTE 'DROP TRIGGER enforce_document_number_unique ON client_information_records';
                    END IF;

                    EXECUTE 'CREATE TRIGGER enforce_document_number_unique
                        BEFORE INSERT OR UPDATE ON client_information_records
                        FOR EACH ROW
                        WHEN (NEW.deleted_at IS NULL)
                        EXECUTE FUNCTION check_document_number_unique()';
                END $$;
            `);

            await this.dataSource.query('COMMIT');
        } catch (error) {
            await this.dataSource.query('ROLLBACK');
            // Do not crash the app on startup for DDL race conditions; log for visibility

            console.error('Failed to setupDocumentNumberUniqueConstraint:', error);
        } finally {
            try {
                await this.dataSource.query(unlockKeyQuery);
            } catch (e) {
                // ignore unlock errors
            }
        }
    }
}

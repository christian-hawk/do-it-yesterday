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
     * Sets up a custom unique constraint for documentNumber that respects soft deletes
     */
    async setupDocumentNumberUniqueConstraint() {
        // Drop the existing unique constraint if it exists
        try {
            await this.dataSource.query(`
                ALTER TABLE client_information_records 
                DROP CONSTRAINT IF EXISTS UQ_active_document_number;
            `);
        } catch (error) {
            console.log('Error dropping constraint, might not exist yet:', error.message);
        }

        // Create function to check uniqueness excluding deleted records
        await this.dataSource.query(`
            CREATE OR REPLACE FUNCTION check_document_number_unique()
            RETURNS TRIGGER AS $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM client_information_records
                    WHERE document_number = NEW.document_number
                    AND deleted_at IS NULL
                    AND id != NEW.id
                ) THEN
                    RAISE EXCEPTION 'Document number % already exists', NEW.document_number;
                END IF;
                RETURN NEW;
            END;
            $$ LANGUAGE plpgsql;
        `);

        // Create trigger to enforce uniqueness
        await this.dataSource.query(`
            DROP TRIGGER IF EXISTS enforce_document_number_unique ON client_information_records;
            
            CREATE TRIGGER enforce_document_number_unique
            BEFORE INSERT OR UPDATE ON client_information_records
            FOR EACH ROW
            WHEN (NEW.deleted_at IS NULL)
            EXECUTE FUNCTION check_document_number_unique();
        `);
    }
}

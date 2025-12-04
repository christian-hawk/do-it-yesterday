import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddShipmentsReleaseFeature20251010135418 implements MigrationInterface {
    name = 'AddShipmentsReleaseFeature20251010135418';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // ========================================
        // 1. ENUMS
        // ========================================
        await queryRunner.query(`DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'document_type') THEN
                CREATE TYPE document_type AS ENUM (
                  'CertificateOfAnalysis','CertificateOfConformance','BatchCertificate','ExecutedBatchRecord',
                  'CertificateOfManufacture','CertificateOfCalibration','ReceivingInspectionForm',
                  'LabReport','LabDeviation','FabricatorDeviation',
                  'HealthGroupReleaseLetter','DataLoggerReport','PhysicalInspectionLabel','Other'
                );
            END IF;
        END $$;`);

        // Extend document_type enum with additional values
        await queryRunner.query(`DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname='document_type' AND e.enumlabel='SampleRequestForm') THEN
                ALTER TYPE document_type ADD VALUE 'SampleRequestForm';
            END IF;
        END $$;`);
        await queryRunner.query(`DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname='document_type' AND e.enumlabel='LabSubmissionForm') THEN
                ALTER TYPE document_type ADD VALUE 'LabSubmissionForm';
            END IF;
        END $$;`);
        await queryRunner.query(`DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname='document_type' AND e.enumlabel='PhysicalInspectionPhoto') THEN
                ALTER TYPE document_type ADD VALUE 'PhysicalInspectionPhoto';
            END IF;
        END $$;`);

        await queryRunner.query(`DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'shipment_status') THEN
                CREATE TYPE shipment_status AS ENUM ('Draft','InReview','WaitingForDocs','ReadyForDisposition','Completed','Cancelled');
            END IF;
        END $$;`);

        await queryRunner.query(`DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'disposition_status') THEN
                CREATE TYPE disposition_status AS ENUM ('Approved','Rejected','Quarantined','Pending','Conditionally Approved');
            END IF;
        END $$;`);

        // ========================================
        // 2. SHIPMENTS TABLE
        // ========================================
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS shipments (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          project_id text,
          project_title text,
          project_status text,
          project_due_date date,
          assignee_name text,
          assignee_title text,

          customer text,
          product_id uuid,
          product_name_and_size text,
          fabricator text,
          shipment_ref text,

          receiving_date date,
          receiving_number text,
          warehouse text,
          is_direct_shipment boolean,

          regulatory_scope text,
          
          is_draft boolean DEFAULT true,
          progress_percent int DEFAULT 0,
          csv_export_uri text,
          
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          deleted_at timestamptz
        );`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_shipments_status ON shipments(project_status);`);

        // ========================================
        // 3. LOTS TABLE
        // ========================================
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS lots (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          shipment_id uuid NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
          lot_number text NOT NULL UNIQUE,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          deleted_at timestamptz
        );`);

        // ========================================
        // 4. SHIPMENT ASSIGNEES TABLE
        // ========================================
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS shipment_assignees (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                shipment_id uuid NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
                user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                role text NOT NULL,
                assigned_at timestamptz NOT NULL DEFAULT now(),
                created_at timestamptz NOT NULL DEFAULT now()
            );
        `);
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS idx_shipment_assignees_shipment ON shipment_assignees(shipment_id);`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS idx_shipment_assignees_user ON shipment_assignees(user_id);`,
        );
        await queryRunner.query(
            `CREATE UNIQUE INDEX IF NOT EXISTS uq_shipment_user_role ON shipment_assignees(shipment_id, user_id, role);`,
        );

        // ========================================
        // 5. SHIPMENT DOCUMENTS TABLE
        // ========================================
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS shipment_documents (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          shipment_id uuid NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
          type text NOT NULL,
          filename text NOT NULL,
          mime_type text,
          storage_uri text,
          sha256 text,
          uploaded_at timestamptz DEFAULT now(),
          parsed_at timestamptz,
          parse_status text,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          deleted_at timestamptz
        );`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_docs_shipment ON shipment_documents(shipment_id);`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_docs_type ON shipment_documents(type);`);

        // ========================================
        // 6. DOCUMENT PARSED FIELDS TABLE
        // ========================================
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS document_parsed_fields (
          document_id uuid NOT NULL REFERENCES shipment_documents(id) ON DELETE CASCADE,
          field_key text NOT NULL,
          value_text text,
          value_number double precision,
          value_boolean boolean,
          value_date date,
          confidence numeric(4,3),
          page int,
          bbox numeric[],
          is_accepted boolean,
          accepted_value_text text,
          accepted_value_number double precision,
          accepted_value_boolean boolean,
          accepted_value_date date,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          deleted_at timestamptz,
          PRIMARY KEY (document_id, field_key)
        );`);

        // ========================================
        // 7. DOCUMENT TABLES
        // ========================================
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS document_tables (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          document_id uuid NOT NULL REFERENCES shipment_documents(id) ON DELETE CASCADE,
          name text,
          rows jsonb,
          page int,
          confidence numeric(4,3),
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          deleted_at timestamptz
        );`);

        // ========================================
        // 8. SHIPMENT STEPS TABLE
        // ========================================
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS shipment_steps (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            shipment_id uuid NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
            name text NOT NULL,
            status text NOT NULL DEFAULT 'Pending',
            step_order int NOT NULL,
            completed_at timestamptz,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
        )`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_steps_shipment ON shipment_steps(shipment_id)`);

        // ========================================
        // 9. SHIPMENT CHECKLIST ITEMS TABLE
        // ========================================
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS shipment_checklist_items (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                shipment_id uuid NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
                document_type text NOT NULL,
                label text NOT NULL,
                is_required boolean DEFAULT false,
                is_archive_only boolean DEFAULT false,
                status text DEFAULT 'Pending',
                document_id uuid REFERENCES shipment_documents(id),
                item_order int NOT NULL,
                created_at timestamptz DEFAULT now(),
                updated_at timestamptz DEFAULT now()
            )
        `);
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS idx_checklist_shipment ON shipment_checklist_items(shipment_id)`,
        );
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_checklist_status ON shipment_checklist_items(status)`);

        // ========================================
        // 10. QUALITY REVIEW TABLE
        // ========================================
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS quality_reviews (
          shipment_id uuid PRIMARY KEY REFERENCES shipments(id) ON DELETE CASCADE,
          is_prev_reviewed boolean,
          previous_review_reference text,
          fabricator_deviation_number text,
          fabricator_rework_number text,
          is_fab_coa_acceptable boolean,
          is_fab_coc_acceptable boolean,
          is_batch_certificate_acceptable boolean,
          is_executed_batch_record_acceptable boolean,
          are_warehouse_reports_acceptable boolean,
          are_temp_data_loggers_acceptable boolean,
          is_exempt_from_testing boolean,
          is_full_testing_required boolean,
          is_annual_confirmatory_required boolean,
          is_identity_testing_required boolean,
          is_packaging_inspection_acceptable boolean,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          deleted_at timestamptz
        );`);

        // ========================================
        // 11. EXPIRY VERIFICATION TABLE
        // ========================================
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS expiry_verifications (
          shipment_id uuid PRIMARY KEY REFERENCES shipments(id) ON DELETE CASCADE,
          date_of_manufacture date,
          shelf_life_value int,
          shelf_life_unit text,
          calculated_expiry_date date,
          product_label_expiry_date text,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          deleted_at timestamptz
        );`);

        // ========================================
        // 12. FINAL DISPOSITION TABLE
        // ========================================
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS final_dispositions (
          shipment_id uuid PRIMARY KEY REFERENCES shipments(id) ON DELETE CASCADE,
          status text,
          qty_value int,
          qty_unit text,
          internal_deviation_number text,
          testing_lab_deviation_number text,
          comments_raw text,
          total_units_received int,
          units_for_inspection int,
          units_for_retains int,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          deleted_at timestamptz
        );`);

        // ========================================
        // 13. DEVIATIONS TABLE
        // ========================================
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS deviations (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          shipment_id uuid NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
          source text,
          deviation_number text,
          title text,
          description text,
          status text,
          opened_at date,
          closed_at date,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          deleted_at timestamptz
        );`);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS "IDX_deviations_shipment_id" 
            ON "deviations" ("shipment_id")
        `);
    }
    

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop tables in reverse order of creation (respecting foreign key dependencies)
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_deviations_shipment_id"`);
        await queryRunner.query(`DROP TABLE IF EXISTS deviations`);
        await queryRunner.query(`DROP TABLE IF EXISTS final_dispositions`);
        await queryRunner.query(`DROP TABLE IF EXISTS expiry_verifications`);
        await queryRunner.query(`DROP TABLE IF EXISTS quality_reviews`);
        await queryRunner.query(`DROP TABLE IF EXISTS shipment_documents`);

        await queryRunner.query(`DROP INDEX IF EXISTS idx_checklist_status`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_checklist_shipment`);
        await queryRunner.query(`DROP TABLE IF EXISTS shipment_checklist_items`);

        await queryRunner.query(`DROP INDEX IF EXISTS idx_steps_shipment`);
        await queryRunner.query(`DROP TABLE IF EXISTS shipment_steps`);

        await queryRunner.query(`DROP TABLE IF EXISTS document_tables`);
        await queryRunner.query(`DROP TABLE IF EXISTS document_parsed_fields`);

        await queryRunner.query(`DROP INDEX IF EXISTS idx_docs_type`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_docs_shipment`);

        await queryRunner.query(`DROP INDEX IF EXISTS uq_shipment_user_role`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_shipment_assignees_user`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_shipment_assignees_shipment`);
        await queryRunner.query(`DROP TABLE IF EXISTS shipment_assignees`);

        await queryRunner.query(`DROP INDEX IF EXISTS idx_shipments_status`);

        // Drop enums
        await queryRunner.query(`DO $$ BEGIN
            IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'disposition_status') THEN
                DROP TYPE disposition_status;
            END IF;
        END $$;`);
        await queryRunner.query(`DO $$ BEGIN
            IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'shipment_status') THEN
                DROP TYPE shipment_status;
            END IF;
        END $$;`);
        await queryRunner.query(`DO $$ BEGIN
            IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'document_type') THEN
                DROP TYPE document_type;
            END IF;
        END $$;`);
    }
}

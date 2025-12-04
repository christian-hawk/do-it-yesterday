import { MigrationInterface, QueryRunner } from 'typeorm';

export class CompleteInitialSchema20240115120000 implements MigrationInterface {
    name = 'CompleteInitialSchema20240115120000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Enable UUID extension
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

        // Create enum types
        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE organization_type_enum AS ENUM (
                    'CLIENT',
                    'IMPORTER',
                    'DISTRIBUTOR',
                    'WHOLESALER',
                    'MAH',
                    'THIRD_PARTY_LOGISTICS',
                    'FABRICATOR',
                    'PRIMARY_PACKAGER',
                    'SECONDARY_PACKAGER',
                    'PACKAGER_LABELER',
                    'TESTER',
                    'MANUFACTURER',
                    'SUPPLIER',
                    'LABELLER'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE sample_retention_annex_enum AS ENUM ('Yes', 'No', 'N/A');
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE dosage_form_enum AS ENUM (
                    'LIQUID',
                    'TABLET',
                    'CAPLETS',
                    'GEL',
                    'PILL',
                    'CAPSULE',
                    'CREAM',
                    'OINTMENT',
                    'LOTION',
                    'SOLUTION',
                    'SUSPENSION',
                    'POWDER',
                    'SPRAY',
                    'DROPS',
                    'PATCH',
                    'INHALER',
                    'INJECTION',
                    'SUPPOSITORY',
                    'OTHER'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE size_unit_enum AS ENUM (
                    'ML',
                    'L',
                    'G',
                    'KG',
                    'MG',
                    'CT',
                    'UNITS',
                    'PIECES',
                    'TABLETS',
                    'CAPSULES',
                    'BOTTLES',
                    'VIALS',
                    'AMPOULES',
                    'SACHETS',
                    'TUBES',
                    'BOXES',
                    'PACKS',
                    'OTHER'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE schedule_enum AS ENUM (
                    'OTC',
                    'PRESCRIPTION',
                    'CONTROLLED',
                    'NARCOTIC',
                    'SCHEDULE_I',
                    'SCHEDULE_II',
                    'SCHEDULE_III',
                    'SCHEDULE_IV',
                    'SCHEDULE_V',
                    'NA',
                    'OTHER'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE services_provided_type_enum AS ENUM (
                    'QCO_SERVICES',
                    'QA_REGULATORY_SUPPORT',
                    'FULL_REGULATORY_COMPLIANCE',
                    'CUSTOM_SERVICES'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        // Create users_role_enum
        await queryRunner.query(`
            CREATE TYPE "users_role_enum" AS ENUM(
                'System Administrator',
                'Quality Control Officer',
                'Disposition Consultant',
                'Auditor'
            );
        `);


        // Create document_type
        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE discontinuation_status_enum AS ENUM (
                    'DISCONTINUED',
                    'DISCONTINUED_RECALL',
                    'ACTIVE',
                    'ON_HOLD',
                    'UNDER_REVIEW',
                    'PENDING_DISCONTINUATION',
                    'TEMPORARILY_UNAVAILABLE',
                    'OTHER'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        // Create shipment_status
        await queryRunner.query(`
            CREATE TYPE shipment_status AS ENUM (
                'Draft', 'InReview', 'WaitingForDocs', 'ReadyForDisposition', 'Completed', 'Cancelled'
            );
        `);

        // Create disposition_status
        await queryRunner.query(`
            CREATE TYPE disposition_status AS ENUM (
                'Approved', 'Rejected', 'Quarantined', 'Pending', 'Conditionally Approved'
            );
        `);

        // Create testing_status_enum
        await queryRunner.query(`
            CREATE TYPE testing_status_enum AS ENUM (
                'Not Scheduled', 'Scheduled', 'In Progress', 'Complete', 'TBD'
            );
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE mfa_method_type_enum AS ENUM ('TOTP', 'SMS');
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE mfa_method_status_enum AS ENUM ('PENDING', 'ACTIVE', 'INACTIVE');
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE auth_logs_type_enum AS ENUM (
                    'INVALID_PASSWORD',
                    'INVALID_MFA_CODE',
                    'INVALID_DEVICE_VERIFICATION',
                    'PASSWORD_MIGRATION_FAILED'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);
        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE auth_devices_status_enum AS ENUM (
                    'Pending',
                    'Trusted',
                    'Rejected'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE entity_type_enum AS ENUM (
                    'CLIENT_RECORD',
                    'ORGANIZATION',
                    'PRODUCT_PROCESS'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE disposition_process_contact_type_enum AS ENUM (
                    'QA_DOC_PACKAGE_PROVIDER',
                    'RECEIVING_DOCS_PROVIDER',
                    'TEMP_DATA_LOGGER'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE document_control_type_enum AS ENUM (
                    'YES',
                    'HARD_COPY',
                    'ECOPY',
                    'NO',
                    'NA'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE activity_type_enum AS ENUM (
                    'IMPORTER',
                    'DISTRIBUTOR',
                    'WHOLESALER',
                    'PACKAGER_LABELLER',
                    'NA_MARKETING_COMPANY_ONLY'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE storage_type_enum AS ENUM (
                    'DIRECT_SHIP',
                    'THIRD_PARTY_WAREHOUSE',
                    'OWN_WAREHOUSE'
                );
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        await queryRunner.query(`
            CREATE TYPE general_overview_type_enum AS ENUM (
                'PRODUCT_DESCRIPTION',
                'INTENDED_USE',
                'DOSAGE_ADMINISTRATION',
                'CONTRAINDICATIONS',
                'WARNINGS_PRECAUTIONS',
                'ADVERSE_REACTIONS',
                'DRUG_INTERACTIONS',
                'STORAGE_HANDLING',
                'OTHER'
            )
        `);

        // Create users table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "users" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "email" varchar(255) NOT NULL,
                "password" varchar(255) NOT NULL,
                "role" varchar NOT NULL DEFAULT 'USER',
                "status" varchar NOT NULL DEFAULT 'PENDING',
                "failed_login_attempts" integer NOT NULL DEFAULT '0',
                "hashed_refresh_token" varchar(255),
                "password_reset_token" text,
                "verification_token" varchar(255),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "UQ_users_email" UNIQUE ("email"),
                CONSTRAINT "PK_users" PRIMARY KEY ("id")
            )
        `);

        // Create organizations table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "organizations" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "organization_name" varchar(255) NOT NULL,
                "address" text,
                "country" varchar(100),
                "organization_type" organization_type_enum,
                "del_number" varchar(100),
                "has_del" boolean NOT NULL DEFAULT false,
                "nhp_site_licence" varchar(100),
                "has_nhp_site_licence" boolean DEFAULT false,
                "mdel_number" varchar(100),
                "has_mdel" boolean DEFAULT false,
                "dealers_licence" varchar(100),
                "has_dealers_licence" boolean DEFAULT false,
                "is_license_available" boolean DEFAULT true,
                "testing_service_api" boolean DEFAULT false,
                "testing_service_id" boolean DEFAULT false,
                "testing_service_confirmatory" boolean DEFAULT false,
                "special_lab_notes" text,
                "lot_release_blocked_until_confirmatory" boolean,
                "lot_release_comments" text,
                "is_mra" boolean DEFAULT false,
                "sample_retention_annex" sample_retention_annex_enum,
                "sample_retention_comments" varchar,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_organizations" PRIMARY KEY ("id")
            )
        `);

        // Create contacts table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "contacts" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "full_name" varchar(255) NOT NULL,
                "position_title" varchar(255),
                "email" varchar(255),
                "phone" varchar(50),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_contacts" PRIMARY KEY ("id")
            )
        `);

        // Create entity_contacts table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "entity_contacts" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "contact_id" uuid NOT NULL,
                "entity_id" uuid NOT NULL,
                "entity_type" entity_type_enum NOT NULL,
                "role_description" varchar(255),
                "context" varchar(255),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_entity_contacts" PRIMARY KEY ("id")
            )
        `);

        // Create products table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "products" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_name" varchar(255) NOT NULL,
                "alternate_name" varchar(255),
                "client_product_number" varchar(255),
                "size" integer,
                "size_unit" size_unit_enum,
                "dosage_form" dosage_form_enum,
                "din" varchar(50),
                "npn" varchar(50),
                "active_ingredients" text,
                "shelf_life_months" integer,
                "schedule" schedule_enum,
                "labelled_storage_conditions" text,
                "discontinuation_status" discontinuation_status_enum,
                "mah_organization_id" uuid,
                "current_status_notes" text,
                "discontinuation_notes" text,
                "upc_gtin" varchar(50),
                "batch_sizes" text,
                "on_hold_details" text,
                "is_reworked" boolean DEFAULT false,
                "rework_details" text,
                "original_product_id" uuid,
                "approval_launch_notes" text,
                "general_comments" text,
                "last_updated_by" varchar(100),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_products" PRIMARY KEY ("id")
            )
        `);

        // Create product_organization_roles table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "product_organization_roles" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "organization_id" uuid NOT NULL,
                "role_type" organization_type_enum NOT NULL,
                "is_primary_for_role" boolean DEFAULT false,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_product_organization_roles" PRIMARY KEY ("id")
            )
        `);

        // Create sops table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "sops" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "zenqms_id" varchar(255),
                "sop_number" varchar(255),
                "sop_title" varchar(500),
                "sop_revision" varchar(50),
                "revision_date" date,
                "next_review_date" date,
                "document_url" text,
                "managed_by" varchar(255),
                "context" varchar(255),
                "warehouse_detail_id" uuid,
                "last_synced_at" TIMESTAMP,
                "sync_status" varchar(50),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "UQ_sops_zenqms_id" UNIQUE ("zenqms_id"),
                CONSTRAINT "PK_sops" PRIMARY KEY ("id")
            )
        `);

        // Create warehouse_details table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "warehouse_details" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "organization_id" uuid,
                "warehouse_name" varchar(255),
                "storage_type" varchar(50),
                "warehouse_address" varchar(500),
                "warehouse_website" varchar(255),
                "warehouse_contact_id" uuid,
                "client_importer_del_annex" boolean DEFAULT false,
                "has_own_qms" boolean DEFAULT false,
                "uses_qnc_qms" boolean DEFAULT false,
                "temp_monitoring_vendor" varchar(255),
                "temp_monitoring_report_frequency" varchar(50),
                "temp_monitoring_automated_alerts" boolean DEFAULT false,
                "temp_monitoring_client_downloads" boolean DEFAULT false,
                "temp_monitoring_self_inspection" boolean DEFAULT false,
                "sanitation_performed_by" varchar(100),
                "sanitation_self_inspection_freq" varchar(50),
                "pest_control_vendor" varchar(255),
                "pest_control_self_inspection_freq" varchar(50),
                "temperature_controlled" boolean DEFAULT false,
                "temperature_range" varchar(50),
                "gmp_certified" boolean DEFAULT false,
                "gmp_certification_number" varchar(100),
                "gdp_certified" boolean DEFAULT false,
                "gdp_certification_number" varchar(100),
                "special_handling_requirements" text,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_warehouse_details" PRIMARY KEY ("id")
            )
        `);

        // Create warehouse_product_management table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "warehouse_product_management" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "warehouse_detail_id" uuid NOT NULL,
                "status_control_primary" varchar(50),
                "wms_system_name" varchar(100),
                "placard_control_ref" varchar(100),
                "new_product_setup_process" text,
                "storage_ambient15_30_c" boolean NOT NULL DEFAULT false,
                "storage_cold_chain2_8_c" boolean NOT NULL DEFAULT false,
                "storage_ambient15_25_c" boolean DEFAULT false,
                "storage_aerosol_cage" boolean DEFAULT false,
                "storage_controlled_drug_cage" boolean DEFAULT false,
                "storage_other_desc" varchar(255),
                "product_tracking_unit" varchar(50),
                "wms_screenshot_on_receipt" boolean DEFAULT false,
                "wms_screenshot_on_disposition" boolean DEFAULT false,
                "has_quarantine_area" boolean DEFAULT true,
                "has_cold_storage" boolean DEFAULT false,
                "has_humidity_control" boolean DEFAULT false,
                "inventory_on_zen_qms" boolean DEFAULT true,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_warehouse_product_management" PRIMARY KEY ("id")
            )
        `);

        // Create client_information_records table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "client_information_records" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_name" varchar(255) NOT NULL,
                "document_number" varchar(50) NOT NULL,
                "client_address" text,
                "client_website" varchar(255),
                "as_of_date" date NOT NULL,
                "services_provided_by_qc" varchar(50),
                "general_overview_notes" text,
                "document_control_to_client" varchar(50),
                "sop_training_delivery_electronically" boolean NOT NULL DEFAULT false,
                "sop_training_delivery_onsite" boolean NOT NULL DEFAULT false,
                "sop_training_arranged_by" varchar(255),
                "document_control_to_client_contact_id" uuid,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_records" PRIMARY KEY ("id")
            )
        `);

        // Create disposition_process_configs table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "disposition_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "product_id" uuid,
                "qa_doc_package_provider_contact_id" uuid,
                "receiving_docs_provider_contact_id" uuid,
                "temp_data_logger_contact_id" uuid,
                "sampling_required" boolean DEFAULT false,
                "sampling_notes" text,
                "packaging_inspection_by_qnc" boolean DEFAULT false,
                "packaging_inspection_by_qnc_comments" text,
                "test_sample_requires_datalogger" boolean DEFAULT false,
                "test_sample_requires_datalogger_comments" text,
                "sample_request_email_to" varchar(255),
                "sample_request_email_cc" varchar(500),
                "release_notification_format" varchar(255),
                "approval_email_to" varchar(255),
                "approval_email_cc" varchar(500),
                "assessment_notes" text,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_disposition_process_configs" PRIMARY KEY ("id")
            )
        `);

        // Create disposition_process_contacts table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "disposition_process_contacts" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "disposition_process_config_id" uuid NOT NULL,
                "contact_id" uuid NOT NULL,
                "contact_type" disposition_process_contact_type_enum,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_disposition_process_contacts" PRIMARY KEY ("id")
            )
        `);

        // Create auth_devices table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "auth_devices" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid NOT NULL,
                "user_agent_id" uuid NOT NULL,
                "fingerprint" varchar(255) NOT NULL,
                "ip_address" varchar(45) NOT NULL,
                "status" varchar(50) NOT NULL DEFAULT 'PENDING',
                "verification_code" varchar(255),
                "verified_at" TIMESTAMP,
                "last_login_at" TIMESTAMP,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "UQ_auth_devices_fingerprint" UNIQUE ("fingerprint"),
                CONSTRAINT "PK_auth_devices" PRIMARY KEY ("id")
            )
        `);

        // Create mfa_methods table (instead of mfa)
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "mfa_methods" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid NOT NULL,
                "type" mfa_method_type_enum NOT NULL,
                "secret" varchar(255),
                "identifier" varchar(255) NOT NULL,
                "is_default" boolean NOT NULL DEFAULT false,
                "status" mfa_method_status_enum DEFAULT 'PENDING',
                "failed_attempts" integer DEFAULT 0,
                "locked_until" timestamp,
                "otp_generated_at" timestamp,
                "last_verified_at" TIMESTAMP,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_mfa_methods" PRIMARY KEY ("id")
            )
        `);

        // Create auth_logs table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "auth_logs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid,
                "type" auth_logs_type_enum NOT NULL,
                "ip_address" varchar(45),
                "user_agent_id" uuid,
                "fingerprint" varchar(255),
                "details" json,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" timestamp,
                CONSTRAINT "PK_auth_logs" PRIMARY KEY ("id")
            )
        `);

        // Create user_agents table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "user_agents" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "full_user_agent" text NOT NULL,
                "browser" varchar(100),
                "os" varchar(100),
                "device_type" varchar(50),
                "parsed_user_agent" varchar(255) NOT NULL DEFAULT '',
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_user_agents" PRIMARY KEY ("id")
            )
        `);

        // Create password_history table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "password_history" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid NOT NULL,
                "hashed_password" varchar(255) NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_password_history" PRIMARY KEY ("id")
            )
        `);

        // Create batch_records table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "batch_records" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "batch_number" varchar(100) NOT NULL,
                "manufacture_date" date,
                "expiry_date" date,
                "released_date" date,
                "quantity" integer,
                "status" varchar(50) NOT NULL DEFAULT 'ACTIVE',
                "notes" text,
                "release_notes" text,
                "qc_officer_id" uuid,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_batch_records" PRIMARY KEY ("id")
            )
        `);

        // Create change_control_forms table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "change_control_forms" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "ccf_number" varchar(50) UNIQUE,
                "description" text NOT NULL,
                "status" varchar(50),
                "date_opened" timestamp,
                "date_closed" timestamp,
                "responsible_person_id" uuid,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_change_control_forms" PRIMARY KEY ("id")
            )
        `);

        // Create product_deviations table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "product_deviations" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "deviation_number" varchar(50) UNIQUE,
                "description" text NOT NULL,
                "reference_note" text,
                "date_opened" date,
                "date_closed" date,
                "impact" text,
                "resolution" text,
                "status" varchar(50),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_product_deviations" PRIMARY KEY ("id")
            )
        `);

        // Create packaging_components table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "packaging_components" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "component_type" varchar(100) NOT NULL,
                "component_number_code" varchar(100),
                "revision" varchar(50),
                "revision_date" date,
                "qa_review_date" date,
                "upc_gtin" varchar(50),
                "description" varchar(255),
                "specification_id" uuid,
                "is_current_version" boolean DEFAULT true,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_packaging_components" PRIMARY KEY ("id")
            )
        `);

        // Create specifications table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "specifications" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "specification_type" varchar(100) NOT NULL,
                "document_number" varchar(255),
                "revision" varchar(50),
                "revision_date" date,
                "effective_date" date,
                "description" text,
                "related_spec_qty" varchar(50),
                "is_master" boolean,
                "file_path_or_reference" varchar(500),
                "is_current_version" boolean DEFAULT true,
                "source_organization_id" uuid,
                "regulatory_review_required" boolean DEFAULT false,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_specifications" PRIMARY KEY ("id")
            )
        `);

        // Create product_testing_requirements table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "product_testing_requirements" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "test_type" varchar(100) NOT NULL,
                "frequency" varchar(100),
                "is_required" boolean DEFAULT true,
                "testing_organization_id" uuid,
                "uic_required" boolean DEFAULT false,
                "uic_exempt_reason" varchar(255),
                "ui_cert_expiry_date" date,
                "certificate_validation_date" date,
                "exemption_notes" text,
                "comments" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_product_testing_requirements" PRIMARY KEY ("id")
            )
        `);

        // Create client_information_record_* tables
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "client_information_record_document_approvals" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "signed_by" varchar(255),
                "signer_name" varchar(255),
                "signing_reason" text,
                "signing_time" timestamp,
                "signature_hash" varchar(255),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_document_approvals" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "client_information_record_general_overview" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "overview_type" varchar(100),
                "is_selected" boolean DEFAULT false,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_general_overview" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "client_information_record_licensable_activities" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "activity_type" activity_type_enum,
                "is_selected" boolean DEFAULT false,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_licensable_activities" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "client_information_record_organizations" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "organization_id" uuid NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_organizations" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "client_information_record_product_storage" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "storage_type" storage_type_enum,
                "is_selected" boolean DEFAULT false,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_product_storage" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "client_information_record_products" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "product_id" uuid NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_products" PRIMARY KEY ("id")
            )
        `);

        // Create process config tables
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "complaints_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "intake_report_organization_id" uuid,
                "intake_report_phone" varchar(50),
                "intake_report_email" varchar(255),
                "first_provided_to_email" varchar(255),
                "qnc_receives_from_email" varchar(255),
                "qnc_sends_to_email" varchar(255),
                "reconciliation_required" boolean DEFAULT false,
                "reconciliation_frequency" varchar(50),
                "investigation_report_from" varchar(100),
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_complaints_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "complaints_process_config_sops" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "complaints_process_config_id" uuid NOT NULL,
                "sop_id" uuid NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_complaints_process_config_sops" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "destruction_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "warehouse_detail_id" uuid,
                "approved_by_qnc_only" boolean DEFAULT false,
                "approved_by_qnc_and_client" boolean DEFAULT false,
                "warehouse_damage_report_ref" varchar(255),
                "product_on_hold_report_details" text,
                "short_dated_report_details" text,
                "certificate_of_destruction_req" boolean DEFAULT false,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_destruction_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "hc_lot_release_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "product_id" uuid,
                "submitted_by" varchar(255),
                "submission_email_to" varchar(255),
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_hc_lot_release_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "mandatory_problem_reporting_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "assessment_organization" varchar(255),
                "assessment_email" varchar(255),
                "reporting_to_hc_organization" varchar(255),
                "reporting_to_hc_email" varchar(255),
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_mandatory_problem_reporting_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "medical_device_release_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "received_into_quarantine" boolean DEFAULT false,
                "verification_by_qc_required" boolean DEFAULT false,
                "destruction_approved_by_qc" boolean DEFAULT false,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_medical_device_release_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "pv_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "ae_assessment_organization_id" uuid,
                "ae_reporting_email" varchar(255),
                "pms_organization_id" uuid,
                "pms_email" varchar(255),
                "literature_search_organization_id" uuid,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_pv_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "pv_process_config_sops" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "pv_process_config_id" uuid NOT NULL,
                "sop_id" uuid NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_pv_process_config_sops" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "recall_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "emergency_contact1_id" uuid,
                "emergency_contact2_id" uuid,
                "reporting_to_hc_contact_id" uuid,
                "follow_up_to_hc_contact_id" uuid,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_recall_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "returns_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "has_no_return_policy" boolean DEFAULT false,
                "uses_warehouse_returns_form" boolean DEFAULT false,
                "no_return_policy_comments" text,
                "warehouse_returns_form_comments" text,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_returns_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "shipping_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "warehouse_detail_id" uuid,
                "product_id" uuid,
                "direction" varchar(50),
                "controlled_temp_shipping_used" boolean DEFAULT false,
                "container_or_vehicle_type" text,
                "temp_data_loggers_used" boolean DEFAULT false,
                "logger_type" varchar(100),
                "logger_location" varchar(255),
                "heated_service_required" boolean DEFAULT false,
                "heated_service_date_range" varchar(100),
                "protect_from_freezing_required" boolean DEFAULT false,
                "transportation_provider_name" varchar(255),
                "logistics_contact_id" uuid,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_shipping_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "temp_excursion_post_release_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_information_record_id" uuid NOT NULL,
                "how_event_logged" varchar(50),
                "intake_organization_id" uuid,
                "client_qa_contact_email" varchar(255),
                "client_procedure_ref" varchar(255),
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_temp_excursion_post_release_configs" PRIMARY KEY ("id")
            )
        `);

        // Create foreign key constraints
        await queryRunner.query(`
            ALTER TABLE IF EXISTS "entity_contacts" 
            ADD CONSTRAINT "FK_entity_contacts_contact_id" 
            FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "product_organization_roles"
            ADD CONSTRAINT "FK_product_organization_roles_product_id"
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "product_organization_roles"
            ADD CONSTRAINT "FK_product_organization_roles_organization_id"
            FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "products"
            ADD CONSTRAINT "FK_products_mah_organization_id"
            FOREIGN KEY ("mah_organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "products"
            ADD CONSTRAINT "FK_products_original_product_id"
            FOREIGN KEY ("original_product_id") REFERENCES "products"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "disposition_process_contacts"
            ADD CONSTRAINT "FK_disposition_process_contacts_contact_id"
            FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "warehouse_details"
            ADD CONSTRAINT "FK_warehouse_details_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "warehouse_details"
            ADD CONSTRAINT "FK_warehouse_details_organization_id"
            FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "warehouse_details"
            ADD CONSTRAINT "FK_warehouse_details_warehouse_contact_id"
            FOREIGN KEY ("warehouse_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "warehouse_product_management"
            ADD CONSTRAINT "FK_warehouse_product_management_warehouse_detail_id"
            FOREIGN KEY ("warehouse_detail_id") REFERENCES "warehouse_details"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "disposition_process_configs"
            ADD CONSTRAINT "FK_disposition_process_configs_cir_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "disposition_process_configs"
            ADD CONSTRAINT "FK_disposition_process_configs_product_id"
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "disposition_process_configs"
            ADD CONSTRAINT "FK_disposition_process_configs_qa_doc_contact_id"
            FOREIGN KEY ("qa_doc_package_provider_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "disposition_process_configs"
            ADD CONSTRAINT "FK_disposition_process_configs_receiving_docs_contact_id"
            FOREIGN KEY ("receiving_docs_provider_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "disposition_process_configs"
            ADD CONSTRAINT "FK_disposition_process_configs_temp_logger_contact_id"
            FOREIGN KEY ("temp_data_logger_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "auth_devices" 
            ADD CONSTRAINT "FK_auth_devices_user_id" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "auth_devices" 
            ADD CONSTRAINT "FK_auth_devices_user_agent_id" 
            FOREIGN KEY ("user_agent_id") REFERENCES "user_agents"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "mfa_methods" 
            ADD CONSTRAINT "FK_mfa_methods_user_id" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "auth_logs"
            ADD CONSTRAINT "FK_auth_logs_user_id"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "auth_logs"
            ADD CONSTRAINT "FK_auth_logs_user_agent_id"
            FOREIGN KEY ("user_agent_id") REFERENCES "user_agents"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "password_history" 
            ADD CONSTRAINT "FK_password_history_user_id" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "batch_records" 
            ADD CONSTRAINT "FK_batch_records_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "change_control_forms" 
            ADD CONSTRAINT "FK_change_control_forms_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "product_deviations"
            ADD CONSTRAINT "FK_product_deviations_product_id"
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "packaging_components" 
            ADD CONSTRAINT "FK_packaging_components_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "specifications" 
            ADD CONSTRAINT "FK_specifications_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "product_testing_requirements"
            ADD CONSTRAINT "FK_product_testing_requirements_product_id"
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        // New foreign keys from December 3rd migrations
        await queryRunner.query(`
            ALTER TABLE IF EXISTS "disposition_process_contacts"
            ADD CONSTRAINT "FK_disposition_process_contacts_disposition_process_config_id"
            FOREIGN KEY ("disposition_process_config_id") REFERENCES "disposition_process_configs"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "batch_records"
            ADD CONSTRAINT "FK_batch_records_qc_officer_id"
            FOREIGN KEY ("qc_officer_id") REFERENCES "users"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "sops"
            ADD CONSTRAINT "FK_sops_warehouse_detail_id"
            FOREIGN KEY ("warehouse_detail_id") REFERENCES "warehouse_details"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "change_control_forms"
            ADD CONSTRAINT "FK_change_control_forms_responsible_person_id"
            FOREIGN KEY ("responsible_person_id") REFERENCES "users"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "packaging_components"
            ADD CONSTRAINT "FK_packaging_components_specification_id"
            FOREIGN KEY ("specification_id") REFERENCES "specifications"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "specifications"
            ADD CONSTRAINT "FK_specifications_source_organization_id"
            FOREIGN KEY ("source_organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "product_testing_requirements"
            ADD CONSTRAINT "FK_product_testing_requirements_testing_organization_id"
            FOREIGN KEY ("testing_organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "client_information_record_document_approvals"
            ADD CONSTRAINT "FK_cir_document_approvals_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "client_information_record_general_overview"
            ADD CONSTRAINT "FK_cir_general_overview_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "client_information_record_licensable_activities"
            ADD CONSTRAINT "FK_cir_licensable_activities_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "client_information_record_organizations"
            ADD CONSTRAINT "FK_cir_organizations_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "client_information_record_organizations"
            ADD CONSTRAINT "FK_cir_organizations_organization_id"
            FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "client_information_record_product_storage"
            ADD CONSTRAINT "FK_cir_product_storage_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "client_information_record_products"
            ADD CONSTRAINT "FK_cir_products_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "client_information_record_products"
            ADD CONSTRAINT "FK_cir_products_product_id"
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "complaints_process_configs"
            ADD CONSTRAINT "FK_complaints_process_configs_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "complaints_process_configs"
            ADD CONSTRAINT "FK_complaints_process_configs_intake_report_organization_id"
            FOREIGN KEY ("intake_report_organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "complaints_process_config_sops"
            ADD CONSTRAINT "FK_complaints_process_config_sops_complaints_process_config_id"
            FOREIGN KEY ("complaints_process_config_id") REFERENCES "complaints_process_configs"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "complaints_process_config_sops"
            ADD CONSTRAINT "FK_complaints_process_config_sops_sop_id"
            FOREIGN KEY ("sop_id") REFERENCES "sops"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "destruction_process_configs"
            ADD CONSTRAINT "FK_destruction_process_configs_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "destruction_process_configs"
            ADD CONSTRAINT "FK_destruction_process_configs_warehouse_detail_id"
            FOREIGN KEY ("warehouse_detail_id") REFERENCES "warehouse_details"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "hc_lot_release_configs"
            ADD CONSTRAINT "FK_hc_lot_release_configs_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "hc_lot_release_configs"
            ADD CONSTRAINT "FK_hc_lot_release_configs_product_id"
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "mandatory_problem_reporting_configs"
            ADD CONSTRAINT "FK_mandatory_problem_reporting_configs_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "medical_device_release_configs"
            ADD CONSTRAINT "FK_medical_device_release_configs_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "pv_process_configs"
            ADD CONSTRAINT "FK_pv_process_configs_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "pv_process_configs"
            ADD CONSTRAINT "FK_pv_process_configs_ae_assessment_organization_id"
            FOREIGN KEY ("ae_assessment_organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "pv_process_configs"
            ADD CONSTRAINT "FK_pv_process_configs_pms_organization_id"
            FOREIGN KEY ("pms_organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "pv_process_configs"
            ADD CONSTRAINT "FK_pv_process_configs_literature_search_organization_id"
            FOREIGN KEY ("literature_search_organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "pv_process_config_sops"
            ADD CONSTRAINT "FK_pv_process_config_sops_pv_process_config_id"
            FOREIGN KEY ("pv_process_config_id") REFERENCES "pv_process_configs"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "pv_process_config_sops"
            ADD CONSTRAINT "FK_pv_process_config_sops_sop_id"
            FOREIGN KEY ("sop_id") REFERENCES "sops"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "recall_process_configs"
            ADD CONSTRAINT "FK_recall_process_configs_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "recall_process_configs"
            ADD CONSTRAINT "FK_recall_process_configs_emergency_contact1_id"
            FOREIGN KEY ("emergency_contact1_id") REFERENCES "contacts"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "recall_process_configs"
            ADD CONSTRAINT "FK_recall_process_configs_emergency_contact2_id"
            FOREIGN KEY ("emergency_contact2_id") REFERENCES "contacts"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "recall_process_configs"
            ADD CONSTRAINT "FK_recall_process_configs_reporting_to_hc_contact_id"
            FOREIGN KEY ("reporting_to_hc_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "recall_process_configs"
            ADD CONSTRAINT "FK_recall_process_configs_follow_up_to_hc_contact_id"
            FOREIGN KEY ("follow_up_to_hc_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "returns_process_configs"
            ADD CONSTRAINT "FK_returns_process_configs_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "shipping_process_configs"
            ADD CONSTRAINT "FK_shipping_process_configs_warehouse_detail_id"
            FOREIGN KEY ("warehouse_detail_id") REFERENCES "warehouse_details"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "shipping_process_configs"
            ADD CONSTRAINT "FK_shipping_process_configs_product_id"
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "shipping_process_configs"
            ADD CONSTRAINT "FK_shipping_process_configs_logistics_contact_id"
            FOREIGN KEY ("logistics_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "temp_excursion_post_release_configs"
            ADD CONSTRAINT "FK_temp_excursion_post_release_configs_client_information_record_id"
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE IF EXISTS "temp_excursion_post_release_configs"
            ADD CONSTRAINT "FK_temp_excursion_post_release_configs_intake_organization_id"
            FOREIGN KEY ("intake_organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL
        `);

        // Create additional indexes for performance
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_users_email" ON "users" ("email")`);
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_entity_contacts_entity_id" ON "entity_contacts" ("entity_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_entity_contacts_entity_type" ON "entity_contacts" ("entity_type")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_products_product_name" ON "products" ("product_name")`,
        );
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_products_din" ON "products" ("din")`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_products_npn" ON "products" ("npn")`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_auth_devices_user_id" ON "auth_devices" ("user_id")`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_mfa_methods_user_id" ON "mfa_methods" ("user_id")`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_auth_logs_user_id" ON "auth_logs" ("user_id")`);
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_password_history_user_id" ON "password_history" ("user_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_batch_records_product_id" ON "batch_records" ("product_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_batch_records_batch_number" ON "batch_records" ("batch_number")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_change_control_forms_product_id" ON "change_control_forms" ("product_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_product_deviations_product_id" ON "product_deviations" ("product_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_packaging_components_product_id" ON "packaging_components" ("product_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_specifications_product_id" ON "specifications" ("product_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_product_testing_requirements_product_id" ON "product_testing_requirements" ("product_id")`,
        );

        // New indexes from December 3rd migrations
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_batch_records_qc_officer_id" ON "batch_records" ("qc_officer_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_sops_warehouse_detail_id" ON "sops" ("warehouse_detail_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_change_control_forms_responsible_person_id" ON "change_control_forms" ("responsible_person_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_change_control_forms_ccf_number" ON "change_control_forms" ("ccf_number")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_packaging_components_specification_id" ON "packaging_components" ("specification_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_packaging_components_component_number_code" ON "packaging_components" ("component_number_code")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_packaging_components_is_current_version" ON "packaging_components" ("is_current_version")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_specifications_source_organization_id" ON "specifications" ("source_organization_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_specifications_document_number" ON "specifications" ("document_number")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_specifications_is_current_version" ON "specifications" ("is_current_version")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_product_testing_requirements_testing_organization_id" ON "product_testing_requirements" ("testing_organization_id")`,
        );
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_product_deviations_deviation_number" 
            ON "product_deviations" ("deviation_number")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_product_deviations_status" 
            ON "product_deviations" ("status")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_product_deviations_date_opened" 
            ON "product_deviations" ("date_opened")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key constraints first
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "disposition_process_configs" DROP CONSTRAINT "FK_disposition_process_configs_temp_logger_contact_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "disposition_process_configs" DROP CONSTRAINT "FK_disposition_process_configs_receiving_docs_contact_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "disposition_process_configs" DROP CONSTRAINT "FK_disposition_process_configs_qa_doc_contact_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "disposition_process_configs" DROP CONSTRAINT "FK_disposition_process_configs_product_id"`,
        );
        // await queryRunner.query(
        //     `ALTER TABLE IF EXISTS "disposition_process_configs" DROP CONSTRAINT "FK_disposition_process_configs_cir_id"`,
        // );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "warehouse_product_management" DROP CONSTRAINT "FK_warehouse_product_management_warehouse_detail_id"`,
        );
        await queryRunner.query(`ALTER TABLE IF EXISTS "products" DROP CONSTRAINT "FK_products_original_product_id"`);
        await queryRunner.query(`ALTER TABLE IF EXISTS "products" DROP CONSTRAINT "FK_products_mah_organization_id"`);
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "product_testing_requirements" DROP CONSTRAINT "FK_product_testing_requirements_product_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "specifications" DROP CONSTRAINT "FK_specifications_product_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "packaging_components" DROP CONSTRAINT "FK_packaging_components_product_id"`,
        );
        await queryRunner.query(`ALTER TABLE IF EXISTS "product_deviations" DROP CONSTRAINT "FK_product_deviations_product_id"`);
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "change_control_forms" DROP CONSTRAINT "FK_change_control_forms_product_id"`,
        );
        await queryRunner.query(`ALTER TABLE IF EXISTS "batch_records" DROP CONSTRAINT "FK_batch_records_product_id"`);
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "password_history" DROP CONSTRAINT "FK_password_history_user_id"`,
        );
        await queryRunner.query(`ALTER TABLE IF EXISTS "auth_logs" DROP CONSTRAINT "FK_auth_logs_user_agent_id"`);
        await queryRunner.query(`ALTER TABLE IF EXISTS "auth_logs" DROP CONSTRAINT "FK_auth_logs_user_id"`);
        await queryRunner.query(`ALTER TABLE IF EXISTS "mfa_methods" DROP CONSTRAINT "FK_mfa_methods_user_id"`);
        await queryRunner.query(`ALTER TABLE IF EXISTS "auth_devices" DROP CONSTRAINT "FK_auth_devices_user_agent_id"`);
        await queryRunner.query(`ALTER TABLE IF EXISTS "auth_devices" DROP CONSTRAINT "FK_auth_devices_user_id"`);
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "disposition_process_contacts" DROP CONSTRAINT "FK_disposition_process_contacts_contact_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "warehouse_details" DROP CONSTRAINT "FK_warehouse_details_warehouse_contact_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "warehouse_details" DROP CONSTRAINT "FK_warehouse_details_organization_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "warehouse_details" DROP CONSTRAINT "FK_warehouse_details_client_information_record_id"`,
        );
        // await queryRunner.query(
        //     `ALTER TABLE IF EXISTS "disposition_process_contacts" DROP CONSTRAINT "FK_disposition_process_contacts_config_id"`,
        // );

        // await queryRunner.query(
        //     `ALTER TABLE IF EXISTS "disposition_process_configs" DROP CONSTRAINT "FK_disposition_process_configs_cir_id"`,
        // );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "product_organization_roles" DROP CONSTRAINT "FK_product_organization_roles_organization_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "product_organization_roles" DROP CONSTRAINT "FK_product_organization_roles_product_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE IF EXISTS "entity_contacts" DROP CONSTRAINT "FK_entity_contacts_contact_id"`,
        );

        // Drop indexes
        await queryRunner.query(`DROP INDEX "IDX_product_testing_requirements_product_id"`);
        await queryRunner.query(`DROP INDEX "IDX_specifications_product_id"`);
        await queryRunner.query(`DROP INDEX "IDX_packaging_components_product_id"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_product_deviations_date_opened"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_product_deviations_status"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_product_deviations_product_id"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_product_deviations_deviation_number"`);
        await queryRunner.query(`DROP INDEX "IDX_change_control_forms_product_id"`);
        await queryRunner.query(`DROP INDEX "IDX_batch_records_batch_number"`);
        await queryRunner.query(`DROP INDEX "IDX_batch_records_product_id"`);
        await queryRunner.query(`DROP INDEX "IDX_password_history_user_id"`);
        await queryRunner.query(`DROP INDEX "IDX_auth_logs_user_id"`);
        await queryRunner.query(`DROP INDEX "IDX_mfa_methods_user_id"`);
        await queryRunner.query(`DROP INDEX "IDX_auth_devices_user_id"`);
        await queryRunner.query(`DROP INDEX "IDX_products_npn"`);
        await queryRunner.query(`DROP INDEX "IDX_products_din"`);
        await queryRunner.query(`DROP INDEX "IDX_products_product_name"`);
        await queryRunner.query(`DROP INDEX "IDX_entity_contacts_entity_type"`);
        await queryRunner.query(`DROP INDEX "IDX_entity_contacts_entity_id"`);
        await queryRunner.query(`DROP INDEX "IDX_users_email"`);

        // Drop tables
        await queryRunner.query(`DROP TABLE "temp_excursion_post_release_configs"`);
        await queryRunner.query(`DROP TABLE "shipping_process_configs"`);
        await queryRunner.query(`DROP TABLE "returns_process_configs"`);
        await queryRunner.query(`DROP TABLE "recall_process_configs"`);
        await queryRunner.query(`DROP TABLE "pv_process_config_sops"`);
        await queryRunner.query(`DROP TABLE "pv_process_configs"`);
        await queryRunner.query(`DROP TABLE "medical_device_release_configs"`);
        await queryRunner.query(`DROP TABLE "mandatory_problem_reporting_configs"`);
        await queryRunner.query(`DROP TABLE "hc_lot_release_configs"`);
        await queryRunner.query(`DROP TABLE "destruction_process_configs"`);
        await queryRunner.query(`DROP TABLE "complaints_process_config_sops"`);
        await queryRunner.query(`DROP TABLE "complaints_process_configs"`);
        await queryRunner.query(`DROP TABLE "client_information_record_products"`);
        await queryRunner.query(`DROP TABLE "client_information_record_product_storage"`);
        await queryRunner.query(`DROP TABLE "client_information_record_organizations"`);
        await queryRunner.query(`DROP TABLE "client_information_record_licensable_activities"`);
        await queryRunner.query(`DROP TABLE "client_information_record_general_overview"`);
        await queryRunner.query(`DROP TABLE "client_information_record_document_approvals"`);
        await queryRunner.query(`DROP TABLE "product_testing_requirements"`);
        await queryRunner.query(`DROP TABLE "packaging_components"`);
        await queryRunner.query(`DROP TABLE "specifications"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "product_deviations"`);
        await queryRunner.query(`DROP TABLE "change_control_forms"`);
        await queryRunner.query(`DROP TABLE "batch_records"`);
        await queryRunner.query(`DROP TABLE "password_history"`);
        await queryRunner.query(`DROP TABLE "auth_logs"`);
        await queryRunner.query(`DROP TABLE "auth_devices"`);
        await queryRunner.query(`DROP TABLE "user_agents"`);
        await queryRunner.query(`DROP TABLE "mfa_methods"`);
        await queryRunner.query(`DROP TABLE "disposition_process_contacts"`);
        await queryRunner.query(`DROP TABLE "disposition_process_configs"`);
        await queryRunner.query(`DROP TABLE "client_information_records"`);
        await queryRunner.query(`DROP TABLE "warehouse_product_management"`);
        await queryRunner.query(`DROP TABLE "sops"`);
        await queryRunner.query(`DROP TABLE "warehouse_details"`);
        await queryRunner.query(`DROP TABLE "product_organization_roles"`);
        await queryRunner.query(`DROP TABLE "products"`);
        await queryRunner.query(`DROP TABLE "entity_contacts"`);
        await queryRunner.query(`DROP TABLE "contacts"`);
        await queryRunner.query(`DROP TABLE "organizations"`);
        await queryRunner.query(`DROP TABLE "users"`);

        // Drop enum types
        await queryRunner.query(`DROP TYPE IF EXISTS storage_type_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS activity_type_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS disposition_process_contact_type_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS entity_type_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS auth_logs_type_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS mfa_method_status_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS mfa_method_type_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS discontinuation_status_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS schedule_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS size_unit_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS dosage_form_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS sample_retention_annex_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS organization_type_enum`);
        await queryRunner.query(`DROP TYPE IF EXISTS users_role_enum`);

        // Drop UUID extension
        await queryRunner.query(`DROP EXTENSION IF EXISTS "uuid-ossp"`);
    }
}

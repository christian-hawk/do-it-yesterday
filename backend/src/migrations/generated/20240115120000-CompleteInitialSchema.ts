import { MigrationInterface, QueryRunner } from 'typeorm';

export class CompleteInitialSchema20240115120000 implements MigrationInterface {
    name = 'CompleteInitialSchema20240115120000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create users table
        await queryRunner.query(`
            CREATE TABLE "users" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "email" varchar(255) NOT NULL,
                "password" varchar(255) NOT NULL,
                "role" varchar NOT NULL DEFAULT 'USER',
                "status" varchar NOT NULL DEFAULT 'PENDING',
                "failed_login_attempts" integer NOT NULL DEFAULT '0',
                "hashed_refresh_token" varchar(255),
                "password_reset_token" varchar(255),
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
            CREATE TABLE "organizations" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "organization_name" varchar(255) NOT NULL,
                "address" text,
                "country" varchar(100),
                "organization_type" varchar(50),
                "del_number" varchar(100),
                "has_del" boolean NOT NULL DEFAULT false,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_organizations" PRIMARY KEY ("id")
            )
        `);

        // Create contacts table
        await queryRunner.query(`
            CREATE TABLE "contacts" (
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
            CREATE TABLE "entity_contacts" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "contact_id" uuid NOT NULL,
                "entity_id" uuid NOT NULL,
                "entity_type" varchar(50) NOT NULL,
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
            CREATE TABLE "products" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_name" varchar(255) NOT NULL,
                "alternate_name" varchar(255),
                "client_product_number" varchar(255),
                "size" integer,
                "size_unit" varchar(50),
                "dosage_form" varchar(100),
                "din" varchar(50),
                "npn" varchar(50),
                "active_ingredients" text,
                "shelf_life_months" integer,
                "schedule" varchar(50),
                "labelled_storage_conditions" text,
                "discontinuation_status" varchar(50) NOT NULL DEFAULT 'ACTIVE',
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_products" PRIMARY KEY ("id")
            )
        `);

        // Create product_organization_roles table
        await queryRunner.query(`
            CREATE TABLE "product_organization_roles" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "organization_id" uuid NOT NULL,
                "role" varchar(50) NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_product_organization_roles" PRIMARY KEY ("id")
            )
        `);

        // Create sops table
        await queryRunner.query(`
            CREATE TABLE "sops" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "zenqms_id" varchar(255),
                "sop_number" varchar(255),
                "sop_title" varchar(500),
                "sop_revision" varchar(50),
                "revision_date" date,
                "document_url" text,
                "managed_by" varchar(255),
                "context" varchar(255),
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
            CREATE TABLE "warehouse_details" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "warehouse_id" uuid NOT NULL,
                "contact_person" varchar(255),
                "contact_email" varchar(255),
                "contact_phone" varchar(50),
                "operating_hours" text,
                "storage_capacity" varchar(255),
                "special_requirements" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_warehouse_details" PRIMARY KEY ("id")
            )
        `);

        // Create warehouse_product_management table
        await queryRunner.query(`
            CREATE TABLE "warehouse_product_management" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "warehouse_detail_id" uuid NOT NULL,
                "status_control_primary" varchar(50),
                "wms_system_name" varchar(100),
                "placard_control_ref" varchar(100),
                "new_product_setup_process" text,
                "storage_ambient_15_30c" boolean NOT NULL DEFAULT false,
                "storage_refrigerated_2_8c" boolean NOT NULL DEFAULT false,
                "storage_frozen_minus_20c" boolean NOT NULL DEFAULT false,
                "storage_controlled_room_temp" boolean NOT NULL DEFAULT false,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_warehouse_product_management" PRIMARY KEY ("id")
            )
        `);

        // Create client_information_records table
        await queryRunner.query(`
            CREATE TABLE "client_information_records" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "client_name" varchar(255) NOT NULL,
                "product_id" uuid,
                "organization_id" uuid,
                "status" varchar(50) NOT NULL DEFAULT 'DRAFT',
                "submission_date" date,
                "approval_date" date,
                "expiry_date" date,
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_records" PRIMARY KEY ("id")
            )
        `);

        // Create disposition_process_configs table
        await queryRunner.query(`
            CREATE TABLE "disposition_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "process_name" varchar(255) NOT NULL,
                "process_type" varchar(100) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "config_data" jsonb,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_disposition_process_configs" PRIMARY KEY ("id")
            )
        `);

        // Create disposition_process_contacts table
        await queryRunner.query(`
            CREATE TABLE "disposition_process_contacts" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "config_id" uuid NOT NULL,
                "contact_id" uuid NOT NULL,
                "role" varchar(100) NOT NULL,
                "is_primary" boolean NOT NULL DEFAULT false,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_disposition_process_contacts" PRIMARY KEY ("id")
            )
        `);

        // Create auth_devices table
        await queryRunner.query(`
            CREATE TABLE "auth_devices" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid NOT NULL,
                "user_agent_id" uuid NOT NULL,
                "fingerprint" varchar(255) NOT NULL,
                "ip_address" varchar(45) NOT NULL,
                "status" varchar(50) NOT NULL DEFAULT 'PENDING',
                "verification_code" varchar(255),
                "verified_at" TIMESTAMP,
                "last_used_at" TIMESTAMP,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "UQ_auth_devices_fingerprint" UNIQUE ("fingerprint"),
                CONSTRAINT "PK_auth_devices" PRIMARY KEY ("id")
            )
        `);

        // Create mfa_methods table (instead of mfa)
        await queryRunner.query(`
            CREATE TABLE "mfa_methods" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid NOT NULL,
                "method_type" varchar(50) NOT NULL,
                "secret" varchar(255),
                "backup_codes" text,
                "is_enabled" boolean NOT NULL DEFAULT false,
                "is_primary" boolean NOT NULL DEFAULT false,
                "phone_number" varchar(20),
                "email" varchar(255),
                "last_used_at" TIMESTAMP,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_mfa_methods" PRIMARY KEY ("id")
            )
        `);

        // Create auth_logs table
        await queryRunner.query(`
            CREATE TABLE "auth_logs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid,
                "action" varchar(100) NOT NULL,
                "ip_address" varchar(45),
                "user_agent" text,
                "success" boolean NOT NULL DEFAULT false,
                "failure_reason" varchar(255),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_auth_logs" PRIMARY KEY ("id")
            )
        `);

        // Create user_agents table
        await queryRunner.query(`
            CREATE TABLE "user_agents" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_agent_string" text NOT NULL,
                "browser" varchar(100),
                "browser_version" varchar(50),
                "os" varchar(100),
                "os_version" varchar(50),
                "device_type" varchar(50),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_user_agents" PRIMARY KEY ("id")
            )
        `);

        // Create password_history table
        await queryRunner.query(`
            CREATE TABLE "password_history" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid NOT NULL,
                "password_hash" varchar(255) NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_password_history" PRIMARY KEY ("id")
            )
        `);

        // Create batch_records table
        await queryRunner.query(`
            CREATE TABLE "batch_records" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "batch_number" varchar(100) NOT NULL,
                "manufacturing_date" date,
                "expiry_date" date,
                "quantity" integer,
                "status" varchar(50) NOT NULL DEFAULT 'ACTIVE',
                "notes" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_batch_records" PRIMARY KEY ("id")
            )
        `);

        // Create change_control_forms table
        await queryRunner.query(`
            CREATE TABLE "change_control_forms" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "change_type" varchar(100) NOT NULL,
                "description" text NOT NULL,
                "reason" text,
                "impact_assessment" text,
                "approval_status" varchar(50) NOT NULL DEFAULT 'PENDING',
                "approved_by" uuid,
                "approved_at" TIMESTAMP,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_change_control_forms" PRIMARY KEY ("id")
            )
        `);

        // Create deviations table
        await queryRunner.query(`
            CREATE TABLE "deviations" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "deviation_type" varchar(100) NOT NULL,
                "description" text NOT NULL,
                "severity" varchar(50) NOT NULL,
                "root_cause" text,
                "corrective_action" text,
                "preventive_action" text,
                "status" varchar(50) NOT NULL DEFAULT 'OPEN',
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_deviations" PRIMARY KEY ("id")
            )
        `);

        // Create packaging_components table
        await queryRunner.query(`
            CREATE TABLE "packaging_components" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "component_name" varchar(255) NOT NULL,
                "component_type" varchar(100) NOT NULL,
                "material" varchar(255),
                "specifications" text,
                "supplier" varchar(255),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_packaging_components" PRIMARY KEY ("id")
            )
        `);

        // Create specifications table
        await queryRunner.query(`
            CREATE TABLE "specifications" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "specification_type" varchar(100) NOT NULL,
                "parameter_name" varchar(255) NOT NULL,
                "target_value" varchar(255),
                "tolerance" varchar(255),
                "test_method" varchar(255),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_specifications" PRIMARY KEY ("id")
            )
        `);

        // Create product_testing_requirements table
        await queryRunner.query(`
            CREATE TABLE "product_testing_requirements" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "test_type" varchar(100) NOT NULL,
                "test_name" varchar(255) NOT NULL,
                "frequency" varchar(100),
                "test_method" text,
                "acceptance_criteria" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_product_testing_requirements" PRIMARY KEY ("id")
            )
        `);

        // Create client_information_record_* tables
        await queryRunner.query(`
            CREATE TABLE "client_information_record_document_approvals" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "document_type" varchar(100) NOT NULL,
                "document_name" varchar(255) NOT NULL,
                "approval_status" varchar(50) NOT NULL DEFAULT 'PENDING',
                "approved_by" uuid,
                "approved_at" TIMESTAMP,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_document_approvals" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "client_information_record_general_overview" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "overview_text" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_general_overview" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "client_information_record_licensable_activities" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "activity_type" varchar(100) NOT NULL,
                "description" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_licensable_activities" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "client_information_record_organizations" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "organization_id" uuid NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_organizations" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "client_information_record_product_storage" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "storage_condition" varchar(255) NOT NULL,
                "temperature_range" varchar(100),
                "humidity_range" varchar(100),
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_product_storage" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "client_information_record_products" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "product_id" uuid NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_client_information_record_products" PRIMARY KEY ("id")
            )
        `);

        // Create process config tables
        await queryRunner.query(`
            CREATE TABLE "complaints_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "process_name" varchar(255) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "config_data" jsonb,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_complaints_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "complaints_process_config_sops" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "config_id" uuid NOT NULL,
                "sop_id" uuid NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_complaints_process_config_sops" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "destruction_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "process_name" varchar(255) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "config_data" jsonb,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_destruction_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "hc_lot_release_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "process_name" varchar(255) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "config_data" jsonb,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_hc_lot_release_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "mandatory_problem_reporting_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "process_name" varchar(255) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "config_data" jsonb,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_mandatory_problem_reporting_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "medical_device_release_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "process_name" varchar(255) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "config_data" jsonb,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_medical_device_release_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "pv_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "process_name" varchar(255) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "config_data" jsonb,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_pv_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "pv_process_config_sops" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "config_id" uuid NOT NULL,
                "sop_id" uuid NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_pv_process_config_sops" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "recall_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "process_name" varchar(255) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "config_data" jsonb,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_recall_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "returns_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "process_name" varchar(255) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "config_data" jsonb,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_returns_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "shipping_process_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "process_name" varchar(255) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "config_data" jsonb,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_shipping_process_configs" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "temp_excursion_post_release_configs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "cir_id" uuid NOT NULL,
                "process_name" varchar(255) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "config_data" jsonb,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP,
                CONSTRAINT "PK_temp_excursion_post_release_configs" PRIMARY KEY ("id")
            )
        `);

        // Create foreign key constraints
        await queryRunner.query(`
            ALTER TABLE "entity_contacts" 
            ADD CONSTRAINT "FK_entity_contacts_contact_id" 
            FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "product_organization_roles" 
            ADD CONSTRAINT "FK_product_organization_roles_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "product_organization_roles" 
            ADD CONSTRAINT "FK_product_organization_roles_organization_id" 
            FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "client_information_records" 
            ADD CONSTRAINT "FK_client_information_records_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE "client_information_records" 
            ADD CONSTRAINT "FK_client_information_records_organization_id" 
            FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE "disposition_process_configs" 
            ADD CONSTRAINT "FK_disposition_process_configs_cir_id" 
            FOREIGN KEY ("cir_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "disposition_process_contacts" 
            ADD CONSTRAINT "FK_disposition_process_contacts_config_id" 
            FOREIGN KEY ("config_id") REFERENCES "disposition_process_configs"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "disposition_process_contacts" 
            ADD CONSTRAINT "FK_disposition_process_contacts_contact_id" 
            FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "auth_devices" 
            ADD CONSTRAINT "FK_auth_devices_user_id" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "auth_devices" 
            ADD CONSTRAINT "FK_auth_devices_user_agent_id" 
            FOREIGN KEY ("user_agent_id") REFERENCES "user_agents"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "mfa_methods" 
            ADD CONSTRAINT "FK_mfa_methods_user_id" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "auth_logs" 
            ADD CONSTRAINT "FK_auth_logs_user_id" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE "password_history" 
            ADD CONSTRAINT "FK_password_history_user_id" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "batch_records" 
            ADD CONSTRAINT "FK_batch_records_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "change_control_forms" 
            ADD CONSTRAINT "FK_change_control_forms_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "deviations" 
            ADD CONSTRAINT "FK_deviations_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "packaging_components" 
            ADD CONSTRAINT "FK_packaging_components_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "specifications" 
            ADD CONSTRAINT "FK_specifications_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "product_testing_requirements" 
            ADD CONSTRAINT "FK_product_testing_requirements_product_id" 
            FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
        `);

        // Create additional indexes for performance
        await queryRunner.query(`CREATE INDEX "IDX_users_email" ON "users" ("email")`);
        await queryRunner.query(`CREATE INDEX "IDX_entity_contacts_entity_id" ON "entity_contacts" ("entity_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_entity_contacts_entity_type" ON "entity_contacts" ("entity_type")`);
        await queryRunner.query(`CREATE INDEX "IDX_products_product_name" ON "products" ("product_name")`);
        await queryRunner.query(`CREATE INDEX "IDX_products_din" ON "products" ("din")`);
        await queryRunner.query(`CREATE INDEX "IDX_products_npn" ON "products" ("npn")`);
        await queryRunner.query(
            `CREATE INDEX "IDX_client_information_records_status" ON "client_information_records" ("status")`,
        );
        await queryRunner.query(
            `CREATE INDEX "IDX_client_information_records_submission_date" ON "client_information_records" ("submission_date")`,
        );
        await queryRunner.query(`CREATE INDEX "IDX_auth_devices_user_id" ON "auth_devices" ("user_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_mfa_methods_user_id" ON "mfa_methods" ("user_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_auth_logs_user_id" ON "auth_logs" ("user_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_auth_logs_action" ON "auth_logs" ("action")`);
        await queryRunner.query(`CREATE INDEX "IDX_password_history_user_id" ON "password_history" ("user_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_batch_records_product_id" ON "batch_records" ("product_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_batch_records_batch_number" ON "batch_records" ("batch_number")`);
        await queryRunner.query(
            `CREATE INDEX "IDX_change_control_forms_product_id" ON "change_control_forms" ("product_id")`,
        );
        await queryRunner.query(`CREATE INDEX "IDX_deviations_product_id" ON "deviations" ("product_id")`);
        await queryRunner.query(
            `CREATE INDEX "IDX_packaging_components_product_id" ON "packaging_components" ("product_id")`,
        );
        await queryRunner.query(`CREATE INDEX "IDX_specifications_product_id" ON "specifications" ("product_id")`);
        await queryRunner.query(
            `CREATE INDEX "IDX_product_testing_requirements_product_id" ON "product_testing_requirements" ("product_id")`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key constraints first
        await queryRunner.query(
            `ALTER TABLE "product_testing_requirements" DROP CONSTRAINT "FK_product_testing_requirements_product_id"`,
        );
        await queryRunner.query(`ALTER TABLE "specifications" DROP CONSTRAINT "FK_specifications_product_id"`);
        await queryRunner.query(
            `ALTER TABLE "packaging_components" DROP CONSTRAINT "FK_packaging_components_product_id"`,
        );
        await queryRunner.query(`ALTER TABLE "deviations" DROP CONSTRAINT "FK_deviations_product_id"`);
        await queryRunner.query(
            `ALTER TABLE "change_control_forms" DROP CONSTRAINT "FK_change_control_forms_product_id"`,
        );
        await queryRunner.query(`ALTER TABLE "batch_records" DROP CONSTRAINT "FK_batch_records_product_id"`);
        await queryRunner.query(`ALTER TABLE "password_history" DROP CONSTRAINT "FK_password_history_user_id"`);
        await queryRunner.query(`ALTER TABLE "auth_logs" DROP CONSTRAINT "FK_auth_logs_user_id"`);
        await queryRunner.query(`ALTER TABLE "mfa_methods" DROP CONSTRAINT "FK_mfa_methods_user_id"`);
        await queryRunner.query(`ALTER TABLE "auth_devices" DROP CONSTRAINT "FK_auth_devices_user_agent_id"`);
        await queryRunner.query(`ALTER TABLE "auth_devices" DROP CONSTRAINT "FK_auth_devices_user_id"`);
        await queryRunner.query(
            `ALTER TABLE "disposition_process_contacts" DROP CONSTRAINT "FK_disposition_process_contacts_contact_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE "disposition_process_contacts" DROP CONSTRAINT "FK_disposition_process_contacts_config_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE "disposition_process_configs" DROP CONSTRAINT "FK_disposition_process_configs_cir_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE "client_information_records" DROP CONSTRAINT "FK_client_information_records_organization_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE "client_information_records" DROP CONSTRAINT "FK_client_information_records_product_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE "product_organization_roles" DROP CONSTRAINT "FK_product_organization_roles_organization_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE "product_organization_roles" DROP CONSTRAINT "FK_product_organization_roles_product_id"`,
        );
        await queryRunner.query(`ALTER TABLE "entity_contacts" DROP CONSTRAINT "FK_entity_contacts_contact_id"`);

        // Drop indexes
        await queryRunner.query(`DROP INDEX "IDX_product_testing_requirements_product_id"`);
        await queryRunner.query(`DROP INDEX "IDX_specifications_product_id"`);
        await queryRunner.query(`DROP INDEX "IDX_packaging_components_product_id"`);
        await queryRunner.query(`DROP INDEX "IDX_deviations_product_id"`);
        await queryRunner.query(`DROP INDEX "IDX_change_control_forms_product_id"`);
        await queryRunner.query(`DROP INDEX "IDX_batch_records_batch_number"`);
        await queryRunner.query(`DROP INDEX "IDX_batch_records_product_id"`);
        await queryRunner.query(`DROP INDEX "IDX_password_history_user_id"`);
        await queryRunner.query(`DROP INDEX "IDX_auth_logs_action"`);
        await queryRunner.query(`DROP INDEX "IDX_auth_logs_user_id"`);
        await queryRunner.query(`DROP INDEX "IDX_mfa_methods_user_id"`);
        await queryRunner.query(`DROP INDEX "IDX_auth_devices_user_id"`);
        await queryRunner.query(`DROP INDEX "IDX_client_information_records_submission_date"`);
        await queryRunner.query(`DROP INDEX "IDX_client_information_records_status"`);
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
        await queryRunner.query(`DROP TABLE "specifications"`);
        await queryRunner.query(`DROP TABLE "packaging_components"`);
        await queryRunner.query(`DROP TABLE "deviations"`);
        await queryRunner.query(`DROP TABLE "change_control_forms"`);
        await queryRunner.query(`DROP TABLE "batch_records"`);
        await queryRunner.query(`DROP TABLE "password_history"`);
        await queryRunner.query(`DROP TABLE "user_agents"`);
        await queryRunner.query(`DROP TABLE "auth_logs"`);
        await queryRunner.query(`DROP TABLE "mfa_methods"`);
        await queryRunner.query(`DROP TABLE "auth_devices"`);
        await queryRunner.query(`DROP TABLE "disposition_process_contacts"`);
        await queryRunner.query(`DROP TABLE "disposition_process_configs"`);
        await queryRunner.query(`DROP TABLE "client_information_records"`);
        await queryRunner.query(`DROP TABLE "warehouse_product_management"`);
        await queryRunner.query(`DROP TABLE "warehouse_details"`);
        await queryRunner.query(`DROP TABLE "sops"`);
        await queryRunner.query(`DROP TABLE "product_organization_roles"`);
        await queryRunner.query(`DROP TABLE "products"`);
        await queryRunner.query(`DROP TABLE "entity_contacts"`);
        await queryRunner.query(`DROP TABLE "contacts"`);
        await queryRunner.query(`DROP TABLE "organizations"`);
        await queryRunner.query(`DROP TABLE "users"`);
    }
}

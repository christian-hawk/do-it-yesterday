import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNotificationsTables20251021000000 implements MigrationInterface {
    name = 'CreateNotificationsTables20251021000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // ============================================
        // Create notifications table
        // ============================================
        await queryRunner.query(`
            CREATE TABLE "notifications" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid NOT NULL,
                "type" character varying(100) NOT NULL,
                "category" character varying(100) NOT NULL,
                "priority" character varying(20) NOT NULL DEFAULT 'normal',
                "title" character varying(255) NOT NULL,
                "message" text NOT NULL,
                "metadata" jsonb NOT NULL DEFAULT '{}',
                "action_url" character varying(500),
                "related_entity_id" uuid,
                "related_entity_type" character varying(100),
                "is_read" boolean NOT NULL DEFAULT false,
                "read_at" TIMESTAMP,
                "expires_at" TIMESTAMP,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_notifications" PRIMARY KEY ("id")
            )
        `);

        // Add foreign key constraint
        await queryRunner.query(`
            ALTER TABLE "notifications" 
            ADD CONSTRAINT "FK_notifications_user_id" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
        `);

        // Create indexes for performance
        await queryRunner.query(
            `CREATE INDEX "IDX_notifications_user_created" ON "notifications" ("user_id", "created_at" DESC)`,
        );
        await queryRunner.query(`CREATE INDEX "IDX_notifications_user_read" ON "notifications" ("user_id", "is_read")`);
        await queryRunner.query(
            `CREATE INDEX "IDX_notifications_category_priority" ON "notifications" ("category", "priority")`,
        );
        await queryRunner.query(`CREATE INDEX "IDX_notifications_type" ON "notifications" ("type")`);
        await queryRunner.query(
            `CREATE INDEX "IDX_notifications_expires" ON "notifications" ("expires_at") WHERE expires_at IS NOT NULL`,
        );

        // ============================================
        // Create notification_preferences table
        // ============================================
        await queryRunner.query(`
            CREATE TABLE "notification_preferences" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid NOT NULL,
                "channels" jsonb NOT NULL DEFAULT '{"inApp": true, "email": true, "sms": false}',
                "enabled_categories" text[] NOT NULL DEFAULT ARRAY[
                    'SYSTEM_SECURITY',
                    'PROJECT_LIFECYCLE',
                    'TASK_MANAGEMENT',
                    'DOCUMENT_WORKFLOW',
                    'SAMPLE_MANAGEMENT',
                    'DEVIATION_COMPLIANCE',
                    'COLLABORATION',
                    'SYSTEM'
                ],
                "quiet_hours_enabled" boolean NOT NULL DEFAULT false,
                "quiet_hours_start" time,
                "quiet_hours_end" time,
                "desktop_notifications" boolean NOT NULL DEFAULT true,
                "sound_enabled" boolean NOT NULL DEFAULT true,
                "group_by_context" boolean NOT NULL DEFAULT true,
                "security_digest_enabled" boolean NOT NULL DEFAULT true,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_notification_preferences" PRIMARY KEY ("id"),
                CONSTRAINT "UQ_notification_preferences_user_id" UNIQUE ("user_id")
            )
        `);

        // Add foreign key constraint
        await queryRunner.query(`
            ALTER TABLE "notification_preferences" 
            ADD CONSTRAINT "FK_notification_preferences_user_id" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
        `);

        // Create index
        await queryRunner.query(`CREATE INDEX "IDX_notification_preferences_user_id" ON "notification_preferences" ("user_id")`);

        // ============================================
        // Create notification_security_events table
        // ============================================
        await queryRunner.query(`
            CREATE TABLE "notification_security_events" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "notification_id" uuid NOT NULL,
                "severity" character varying(20) NOT NULL,
                "event_type" character varying(100) NOT NULL,
                "user_id" uuid,
                "affected_user_id" uuid,
                "ip_address" inet,
                "user_agent" text,
                "location" character varying(255),
                "device_info" jsonb NOT NULL DEFAULT '{}',
                "details" jsonb NOT NULL DEFAULT '{}',
                "requires_action" boolean NOT NULL DEFAULT false,
                "action_taken" character varying(100),
                "action_taken_at" TIMESTAMP,
                "action_taken_by" uuid,
                "timestamp" TIMESTAMP NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_notification_security_events" PRIMARY KEY ("id")
            )
        `);

        // Add foreign key constraints
        await queryRunner.query(`
            ALTER TABLE "notification_security_events" 
            ADD CONSTRAINT "FK_security_events_notification_id" 
            FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE CASCADE
        `);

        await queryRunner.query(`
            ALTER TABLE "notification_security_events" 
            ADD CONSTRAINT "FK_security_events_user_id" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE "notification_security_events" 
            ADD CONSTRAINT "FK_security_events_affected_user_id" 
            FOREIGN KEY ("affected_user_id") REFERENCES "users"("id") ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE "notification_security_events" 
            ADD CONSTRAINT "FK_security_events_action_taken_by" 
            FOREIGN KEY ("action_taken_by") REFERENCES "users"("id") ON DELETE SET NULL
        `);

        // Create indexes for performance
        await queryRunner.query(
            `CREATE INDEX "IDX_security_events_timestamp" ON "notification_security_events" ("timestamp" DESC)`,
        );
        await queryRunner.query(`CREATE INDEX "IDX_security_events_severity" ON "notification_security_events" ("severity")`);
        await queryRunner.query(
            `CREATE INDEX "IDX_security_events_event_type" ON "notification_security_events" ("event_type")`,
        );
        await queryRunner.query(`CREATE INDEX "IDX_security_events_user_id" ON "notification_security_events" ("user_id")`);
        await queryRunner.query(
            `CREATE INDEX "IDX_security_events_requires_action" ON "notification_security_events" ("requires_action") WHERE requires_action = true`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop tables in reverse order (children first)
        
        // Drop notification_security_events
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_security_events_requires_action"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_security_events_user_id"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_security_events_event_type"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_security_events_severity"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_security_events_timestamp"`);
        await queryRunner.query(`ALTER TABLE "notification_security_events" DROP CONSTRAINT IF EXISTS "FK_security_events_action_taken_by"`);
        await queryRunner.query(`ALTER TABLE "notification_security_events" DROP CONSTRAINT IF EXISTS "FK_security_events_affected_user_id"`);
        await queryRunner.query(`ALTER TABLE "notification_security_events" DROP CONSTRAINT IF EXISTS "FK_security_events_user_id"`);
        await queryRunner.query(`ALTER TABLE "notification_security_events" DROP CONSTRAINT IF EXISTS "FK_security_events_notification_id"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "notification_security_events"`);

        // Drop notification_preferences
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_notification_preferences_user_id"`);
        await queryRunner.query(`ALTER TABLE "notification_preferences" DROP CONSTRAINT IF EXISTS "FK_notification_preferences_user_id"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "notification_preferences"`);

        // Drop notifications
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_notifications_expires"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_notifications_type"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_notifications_category_priority"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_notifications_user_read"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_notifications_user_created"`);
        await queryRunner.query(`ALTER TABLE "notifications" DROP CONSTRAINT IF EXISTS "FK_notifications_user_id"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "notifications"`);
    }
}


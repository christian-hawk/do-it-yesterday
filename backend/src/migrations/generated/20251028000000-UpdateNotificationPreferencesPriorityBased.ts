import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateNotificationPreferencesPriorityBased20251028000000 implements MigrationInterface {
    name = 'UpdateNotificationPreferencesPriorityBased20251028000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // ============================================
        // Update notification_preferences.channels structure
        // Transform from: { inApp: boolean, email: boolean, sms: boolean }
        // To: { inApp: boolean, email: { enabled: boolean, priorities: [] }, sms: { enabled: boolean, priorities: [] } }
        // ============================================

        // Step 1: Backup existing channels data and transform it
        await queryRunner.query(`
            UPDATE notification_preferences
            SET channels = jsonb_build_object(
                'inApp', (channels->>'inApp')::boolean,
                'email', jsonb_build_object(
                    'enabled', COALESCE((channels->>'email')::boolean, true),
                    'priorities', CASE 
                        WHEN COALESCE((channels->>'email')::boolean, true) = true 
                        THEN '["urgent", "high"]'::jsonb
                        ELSE '[]'::jsonb
                    END
                ),
                'sms', jsonb_build_object(
                    'enabled', COALESCE((channels->>'sms')::boolean, false),
                    'priorities', CASE 
                        WHEN COALESCE((channels->>'sms')::boolean, false) = true 
                        THEN '["urgent"]'::jsonb
                        ELSE '[]'::jsonb
                    END
                )
            )
            WHERE channels IS NOT NULL
        `);

        // Step 2: Update default value for new records
        await queryRunner.query(`
            ALTER TABLE notification_preferences 
            ALTER COLUMN channels 
            SET DEFAULT '{"inApp": true, "email": {"enabled": true, "priorities": ["urgent", "high"]}, "sms": {"enabled": false, "priorities": ["urgent"]}}'::jsonb
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // ============================================
        // Revert notification_preferences.channels structure
        // Transform back from priority-based to simple boolean
        // ============================================

        // Step 1: Transform channels back to simple boolean structure
        await queryRunner.query(`
            UPDATE notification_preferences
            SET channels = jsonb_build_object(
                'inApp', (channels->>'inApp')::boolean,
                'email', COALESCE((channels->'email'->>'enabled')::boolean, true),
                'sms', COALESCE((channels->'sms'->>'enabled')::boolean, false)
            )
            WHERE channels IS NOT NULL
        `);

        // Step 2: Restore original default value
        await queryRunner.query(`
            ALTER TABLE notification_preferences 
            ALTER COLUMN channels 
            SET DEFAULT '{"inApp": true, "email": true, "sms": false}'::jsonb
        `);
    }
}


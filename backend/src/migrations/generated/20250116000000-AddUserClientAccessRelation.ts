import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserClientAccessRelation20250116000000 implements MigrationInterface {
    name = 'AddUserClientAccessRelation20250116000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create the junction table for user-client access
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "user_client_access" (
                "user_id" uuid NOT NULL,
                "client_information_record_id" uuid NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
                CONSTRAINT "PK_user_client_access" PRIMARY KEY ("user_id", "client_information_record_id")
            )
        `);

        // Add foreign key constraints
        await queryRunner.query(`
            ALTER TABLE "user_client_access" 
            ADD CONSTRAINT "FK_user_client_access_user_id" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);

        await queryRunner.query(`
            ALTER TABLE "user_client_access" 
            ADD CONSTRAINT "FK_user_client_access_client_id" 
            FOREIGN KEY ("client_information_record_id") REFERENCES "client_information_records"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);

        // Create indexes for better performance
        await queryRunner.query(`
            CREATE INDEX "IDX_user_client_access_user_id" ON "user_client_access" ("user_id")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_user_client_access_client_id" ON "user_client_access" ("client_information_record_id")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_client_access_client_id"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_client_access_user_id"`);

        // Drop foreign key constraints
        await queryRunner.query(
            `ALTER TABLE "user_client_access" DROP CONSTRAINT IF EXISTS "FK_user_client_access_client_id"`,
        );
        await queryRunner.query(
            `ALTER TABLE "user_client_access" DROP CONSTRAINT IF EXISTS "FK_user_client_access_user_id"`,
        );

        // Drop the junction table
        await queryRunner.query(`DROP TABLE IF EXISTS "user_client_access"`);
    }
}

import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import 'dotenv/config';
import { createDataSourceOptions } from '../migrations/config/migration.config';
import appConfig from '../core/config/app.config';
import { UserRole, UserStatus } from '@qc/shared/enums';

/**
 * Seed a default admin user on application startup
 * This script is designed to be idempotent - safe to run multiple times
 */

const DEFAULT_ADMIN_EMAIL = process.env.DEFAULT_ADMIN_EMAIL || 'admin@teammateai.com';
const DEFAULT_ADMIN_PASSWORD = process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@123456';

async function initializeDatabase(): Promise<DataSource> {
    // Use the same configuration as migrations for consistency
    const config = await appConfig();
    const configService = new ConfigService(config);
    const environment = process.env.NODE_ENV || 'development';

    const dataSourceOptions = createDataSourceOptions(configService, environment);
    const dataSource = new DataSource(dataSourceOptions);

    console.log(`🔌 Connecting to database at ${process.env.DB_HOST}:${process.env.DB_PORT}...`);
    await dataSource.initialize();
    console.log('✅ Database connected');

    return dataSource;
}

async function seedAdminUser(dataSource: DataSource): Promise<void> {
    // Hash the password using argon2
    const hashedPassword = await argon2.hash(DEFAULT_ADMIN_PASSWORD, {
        type: argon2.argon2id,
        memoryCost: 65536, // 64 MB
        timeCost: 3,
        parallelism: 4,
    });

    const query = `
        INSERT INTO users (
            email,
            password,
            role,
            status,
            failed_login_attempts,
            created_at,
            updated_at
        ) VALUES (
            $1, $2, $3, $4, $5, NOW(), NOW()
        )
        ON CONFLICT (email) DO UPDATE SET
            role = EXCLUDED.role,
            status = EXCLUDED.status,
            updated_at = NOW()
        RETURNING id, email, role, status
    `;

    const result: Array<{ id: string; email: string; role: string; status: string }> = await dataSource.query(query, [
        DEFAULT_ADMIN_EMAIL,
        hashedPassword,
        UserRole.SYSTEM_ADMIN,
        UserStatus.ACTIVE,
        0,
    ]);

    const user = result[0];
    console.log(`✅ Seeded admin user:`);
    console.log(`   Email: ${user.email}`);
    console.log(`   Role: ${user.role}`);
    console.log(`   Status: ${user.status}`);
    console.log(`   ID: ${user.id}`);
}

async function main(): Promise<void> {
    let dataSource: DataSource | null = null;

    try {
        console.log('🚀 Starting Admin User Seeding...\n');

        // Initialize database connection
        dataSource = await initializeDatabase();

        // Seed admin user
        await seedAdminUser(dataSource);

        console.log('\n✨ Admin user seeding completed successfully!');
    } catch (error) {
        console.error('\n❌ Error during admin user seeding:', error instanceof Error ? error.message : String(error));
        // Don't exit with error code - we don't want to fail the deployment if seeding fails
        console.warn('⚠️  Continuing with application startup...');
    } finally {
        // Close database connection
        if (dataSource?.isInitialized) {
            await dataSource.destroy();
        }
    }
}

main().catch((error) => {
    console.error('Fatal error:', error);
    // Don't exit with error code in production
    if (process.env.NODE_ENV !== 'production') {
        process.exit(1);
    }
});

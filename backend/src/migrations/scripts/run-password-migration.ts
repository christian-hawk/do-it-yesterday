#!/usr/bin/env ts-node

/**
 * CLI script to run password migration from bcrypt to Argon2id
 * 
 * Usage:
 * npm run migration:passwords
 * or
 * ts-node src/migrations/scripts/run-password-migration.ts
 */

import { DataSource } from 'typeorm';
import { AppModule } from '../../app.module';
import { migratePasswordsToArgon2 } from './migrate-passwords-to-argon2';

async function runMigration() {
    console.log('🔐 Starting Password Migration from bcrypt to Argon2id...\n');
    
    try {
        // Create a new DataSource instance
        const dataSource = new DataSource({
            type: 'postgres',
            host: process.env.DB_HOST,
            port: parseInt(process.env.DB_PORT || '5432'),
            username: process.env.DB_USERNAME,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_DATABASE,
            entities: [__dirname + '/../../modules/**/*.entity.ts'],
            synchronize: false,
            logging: true,
        });
        
        // Initialize the connection
        await dataSource.initialize();
        console.log('✅ Database connection established\n');
        
        // Run the migration
        await migratePasswordsToArgon2(dataSource);
        
        // Close the connection
        await dataSource.destroy();
        console.log('✅ Migration completed successfully\n');
        
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

// Run the migration if this script is executed directly
if (require.main === module) {
    runMigration();
}

export { runMigration };

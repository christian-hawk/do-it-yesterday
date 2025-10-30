import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { resolve } from 'path';

// Load environment variables
config({ path: resolve(__dirname, '../../.env') });

/**
 * Temporary script to clear customer field on shipments
 * Use this if you need to clear invalid data before proper migration
 */
async function clearCustomerField() {
    const dataSource = new DataSource({
        type: 'postgres',
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432'),
        username: process.env.DB_USERNAME || 'postgres',
        password: process.env.DB_PASSWORD || 'postgres',
        database: process.env.DB_DATABASE || 'qc_db',
    });

    try {
        console.log('🔌 Connecting to database...');
        await dataSource.initialize();
        console.log('✅ Connected to database');

        console.log('\n🧹 Clearing customer field on all shipments...');
        const result = await dataSource.query(
            `UPDATE shipments SET customer = NULL WHERE customer IS NOT NULL`
        );

        console.log(`✅ Updated ${result[1]} shipments`);

        await dataSource.destroy();
        console.log('\n✅ Complete!');
        process.exit(0);

    } catch (error) {
        console.error('❌ Failed:', error);
        await dataSource.destroy();
        process.exit(1);
    }
}

// Run
clearCustomerField();

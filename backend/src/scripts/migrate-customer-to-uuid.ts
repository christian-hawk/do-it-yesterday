import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { resolve } from 'path';

// Load environment variables
config({ path: resolve(__dirname, '../../.env') });

/**
 * Migration script to convert shipments.customer from text (organization name) to UUID
 *
 * This script:
 * 1. Finds all shipments with text customer values
 * 2. Looks up the organization UUID by name
 * 3. Updates the shipment with the UUID
 */
async function migrateCustomerToUuid() {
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

        // Get all shipments with customer values
        console.log('\n📊 Fetching shipments...');
        const shipments = await dataSource.query(
            `SELECT id, customer FROM shipments WHERE customer IS NOT NULL AND deleted_at IS NULL`
        );
        console.log(`📋 Found ${shipments.length} shipments with customer data`);

        if (shipments.length === 0) {
            console.log('✅ No shipments to migrate');
            await dataSource.destroy();
            return;
        }

        let migratedCount = 0;
        let skippedCount = 0;
        let errorCount = 0;

        for (const shipment of shipments) {
            try {
                // Check if already a valid UUID
                const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
                if (uuidRegex.test(shipment.customer)) {
                    console.log(`⏭️  Shipment ${shipment.id}: Already UUID, skipping`);
                    skippedCount++;
                    continue;
                }

                // Look up organization by name
                console.log(`\n🔍 Shipment ${shipment.id}: Looking up organization "${shipment.customer}"`);
                const orgs = await dataSource.query(
                    `SELECT id, organization_name FROM organizations WHERE organization_name = $1`,
                    [shipment.customer]
                );

                if (!orgs || orgs.length === 0) {
                    console.log(`   ❌ Organization "${shipment.customer}" not found in organizations table`);
                    errorCount++;
                    continue;
                }

                if (orgs.length > 1) {
                    console.log(`   ⚠️  Multiple organizations found with name "${shipment.customer}", using first one`);
                }

                const orgId = orgs[0].id;
                console.log(`   ✅ Found organization ID: ${orgId}`);

                // Update shipment with UUID
                await dataSource.query(
                    `UPDATE shipments SET customer = $1 WHERE id = $2`,
                    [orgId, shipment.id]
                );
                console.log(`   💾 Updated shipment ${shipment.id}`);
                migratedCount++;

            } catch (error) {
                console.error(`   ❌ Error migrating shipment ${shipment.id}:`, error.message);
                errorCount++;
            }
        }

        console.log('\n' + '='.repeat(80));
        console.log('📊 MIGRATION SUMMARY');
        console.log('='.repeat(80));
        console.log(`✅ Migrated: ${migratedCount}`);
        console.log(`⏭️  Skipped (already UUID): ${skippedCount}`);
        console.log(`❌ Errors: ${errorCount}`);
        console.log(`📋 Total: ${shipments.length}`);
        console.log('='.repeat(80));

        await dataSource.destroy();
        console.log('\n✅ Migration complete!');
        process.exit(0);

    } catch (error) {
        console.error('❌ Migration failed:', error);
        await dataSource.destroy();
        process.exit(1);
    }
}

// Run migration
migrateCustomerToUuid();

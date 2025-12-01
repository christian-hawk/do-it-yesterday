import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import 'dotenv/config';
import { createDataSourceOptions } from '../migrations/config/migration.config';
import appConfig from '../core/config/app.config';

/**
 * Seed all default PDF templates on application startup
 * This script is designed to be idempotent - safe to run multiple times
 */

interface TemplateToSeed {
    folderName: string;
    customerId: string | null;
    templateType: string;
}

const TEMPLATES_BASE_PATH = path.join(__dirname, '../modules/shipments/templates');

// Define all templates to seed
// Only seed Jazz as the default template (customer_id = null)
// Customer-specific templates (like mccaughey) should be seeded manually using:
// npm run seed:template mccaughey <customer-id> TEST_REQUEST
const TEMPLATES_TO_SEED: TemplateToSeed[] = [
    { folderName: 'jazz', customerId: null, templateType: 'TEST_REQUEST' },
    // Add more default templates here as needed (customer_id should be null for defaults)
];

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

async function seedTemplate(
    dataSource: DataSource,
    templateFolderName: string,
    customerId: string | null,
    templateType: string,
): Promise<void> {
    const templatePath = path.join(TEMPLATES_BASE_PATH, templateFolderName);

    // Validate template folder exists
    if (!fs.existsSync(templatePath)) {
        console.warn(`⚠️  Template folder not found: ${templatePath} - skipping`);
        return;
    }

    // Check for required files
    const configFile = path.join(templatePath, 'test-request.config.json');
    const htmlFile = path.join(templatePath, 'test-request.template.html');

    if (!fs.existsSync(configFile)) {
        console.warn(`⚠️  Config file not found for ${templateFolderName} - skipping`);
        return;
    }

    if (!fs.existsSync(htmlFile)) {
        console.warn(`⚠️  HTML template file not found for ${templateFolderName} - skipping`);
        return;
    }

    // Read config to extract metadata
    const configContent = fs.readFileSync(configFile, 'utf-8');
    interface ConfigData {
        templateName?: string;
        version?: string;
        description?: string;
    }
    let configData: ConfigData = {};

    try {
        configData = JSON.parse(configContent) as ConfigData;
    } catch (error) {
        console.warn(`⚠️  Invalid JSON in config file for ${templateFolderName} - skipping`);
        return;
    }

    // Build template record
    const template = {
        customer_id: customerId,
        template_type: templateType,
        template_name: configData.templateName || `${templateFolderName} Test Request Form`,
        html_template_path: `${templateFolderName}/test-request.template.html`,
        config_path: `${templateFolderName}/test-request.config.json`,
        version: configData.version || '1.0.0',
        is_active: true,
        description:
            configData.description ||
            (customerId ? `Template for ${customerId} customer` : 'Default template for all customers'),
    };

    // Use different conflict target based on whether customer_id is NULL
    const conflictTarget = customerId ? '(customer_id, template_type)' : '(template_type) WHERE customer_id IS NULL';

    const query = `
        INSERT INTO pdf_templates (
            customer_id,
            template_type,
            template_name,
            html_template_path,
            config_path,
            version,
            is_active,
            description,
            created_at,
            updated_at
        ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW()
        )
        ON CONFLICT ${conflictTarget} DO UPDATE SET
            template_name = EXCLUDED.template_name,
            html_template_path = EXCLUDED.html_template_path,
            config_path = EXCLUDED.config_path,
            version = EXCLUDED.version,
            is_active = EXCLUDED.is_active,
            description = EXCLUDED.description,
            updated_at = NOW()
        RETURNING id
    `;

    const result: Array<{ id: string }> = await dataSource.query(query, [
        template.customer_id,
        template.template_type,
        template.template_name,
        template.html_template_path,
        template.config_path,
        template.version,
        template.is_active,
        template.description,
    ]);

    const insertedId: string = result[0].id;
    console.log(`✅ Seeded template: ${template.template_name} (ID: ${insertedId})`);
}

async function main(): Promise<void> {
    let dataSource: DataSource | null = null;

    try {
        console.log('🚀 Starting PDF Template Seeding...\n');

        // Initialize database connection
        dataSource = await initializeDatabase();
        console.log('✅ Database connected\n');

        // Seed all templates
        for (const template of TEMPLATES_TO_SEED) {
            await seedTemplate(dataSource, template.folderName, template.customerId, template.templateType);
        }

        console.log('\n✨ Template seeding completed successfully!');
    } catch (error) {
        console.error('\n❌ Error during template seeding:', error instanceof Error ? error.message : String(error));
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

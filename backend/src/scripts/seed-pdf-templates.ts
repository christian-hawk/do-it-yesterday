import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import 'dotenv/config';
import { createDataSourceOptions } from '../migrations/config/migration.config';
import appConfig from '../core/config/app.config';

/**
 * Seed script for inserting PDF template configurations into the database
 *
 * Usage:
 *   npm run seed:template <template-folder-name> [customer-id] [template-type]
 *
 * Examples:
 *   npm run seed:template mccaughey mccaughey TEST_REQUEST
 *   npm run seed:template jazz default TEST_REQUEST
 *   npm run seed:template default default TEST_REQUEST
 */

interface TemplateConfig {
    id?: string;
    customer_id: string | null;
    template_type: string;
    template_name: string;
    html_template_path: string;
    config_path: string;
    version: string;
    is_active: boolean;
    description: string;
}

const TEMPLATES_BASE_PATH = path.join(__dirname, '../modules/shipments/templates');

// Initialize database connection using shared configuration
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
    customerId: string | null = null,
    templateType: string = 'TEST_REQUEST',
): Promise<void> {
    const templatePath = path.join(TEMPLATES_BASE_PATH, templateFolderName);

    // Validate template folder exists
    if (!fs.existsSync(templatePath)) {
        throw new Error(
            `Template folder not found: ${templatePath}\n` +
                `Available templates: ${getAvailableTemplates().join(', ')}`,
        );
    }

    // Check for required files
    const configFile = path.join(templatePath, 'test-request.config.json');
    const htmlFile = path.join(templatePath, 'test-request.template.html');

    if (!fs.existsSync(configFile)) {
        throw new Error(`Config file not found: ${configFile}`);
    }

    if (!fs.existsSync(htmlFile)) {
        throw new Error(`HTML template file not found: ${htmlFile}`);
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
        throw new Error(`Invalid JSON in config file: ${configFile}`);
    }

    // Build template record (without ID, let database generate it on insert)
    const template: TemplateConfig = {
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

    // Display template info
    console.log('\n📋 Template Configuration:');
    console.log('─'.repeat(60));
    console.log(`Customer ID:       ${template.customer_id || 'NULL (default template)'}`);
    console.log(`Template Type:     ${template.template_type}`);
    console.log(`Template Name:     ${template.template_name}`);
    console.log(`HTML Path:         ${template.html_template_path}`);
    console.log(`Config Path:       ${template.config_path}`);
    console.log(`Version:           ${template.version}`);
    console.log(`Active:            ${template.is_active}`);
    console.log(`Description:       ${template.description}`);
    console.log('─'.repeat(60));

    // Insert or update in database using business key (customer_id, template_type)
    console.log('\n💾 Upserting into database...');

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
    console.log(`✅ Template upserted successfully!`);
    console.log(`   ID: ${insertedId}`);
}

function getAvailableTemplates(): string[] {
    if (!fs.existsSync(TEMPLATES_BASE_PATH)) {
        return [];
    }

    return fs
        .readdirSync(TEMPLATES_BASE_PATH)
        .filter((item) => {
            const itemPath = path.join(TEMPLATES_BASE_PATH, item);
            return fs.statSync(itemPath).isDirectory();
        });
}

// Main execution
async function main(): Promise<void> {
    let dataSource: DataSource | null = null;

    try {
        const args = process.argv.slice(2);

        if (args.length === 0) {
            console.log('📚 PDF Template Seeder');
            console.log('─'.repeat(60));
            console.log('\nUsage:');
            console.log('  npm run seed:template <folder-name> [customer-id] [template-type]');
            console.log('\nArguments:');
            console.log('  folder-name    - Template folder name (required)');
            console.log('  customer-id    - Customer ID (default: null for default template)');
            console.log('  template-type  - Template type (default: "TEST_REQUEST")');
            console.log('\nExamples:');
            console.log('  npm run seed:template mccaughey mccaughey TEST_REQUEST');
            console.log('  npm run seed:template jazz default TEST_REQUEST');
            console.log('  npm run seed:template default default TEST_REQUEST');
            console.log('\nAvailable Templates:');
            const available = getAvailableTemplates();
            if (available.length > 0) {
                for (const t of available) {
                    console.log(`  - ${t}`);
                }
            } else {
                console.log('  No templates found');
            }
            console.log('─'.repeat(60));
            return;
        }

        const templateFolder = args[0];
        const customerId = args[1] && args[1] !== 'default' ? args[1] : null;
        const templateType = args[2] || 'TEST_REQUEST';

        console.log('🚀 Starting PDF Template Seed Script...\n');

        // Initialize database connection
        dataSource = await initializeDatabase();
        console.log('✅ Database connected\n');

        // Seed template
        await seedTemplate(dataSource, templateFolder, customerId, templateType);
        console.log('\n✨ Template seeding completed successfully!');
    } catch (error) {
        console.error('\n❌ Error:', error instanceof Error ? error.message : String(error));
        process.exit(1);
    } finally {
        // Close database connection
        if (dataSource?.isInitialized) {
            await dataSource.destroy();
        }
    }
}

main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});

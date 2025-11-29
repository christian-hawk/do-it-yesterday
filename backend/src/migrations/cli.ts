#!/usr/bin/env node

/**
 * Migration CLI Tool
 *
 * Provides a command-line interface for managing database migrations
 * with rollback support and production safety features.
 */

import { Command } from 'commander';
import { DataSource } from 'typeorm';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { ConfigService } from '@nestjs/config';
import { createDataSourceOptions } from './config/migration.config';
import { createBackup } from './scripts/backup';
import appConfig from '../core/config/app.config';

// Environment variables are loaded via -r dotenv/config in package.json
// This ensures compatibility with both local development (.env file) and production (env vars)

const program = new Command();

// Unified configuration loader using NestJS ConfigService
async function loadConfiguration(): Promise<{
    dataSource: DataSource;
    configService: ConfigService;
    environment: string;
}> {
    const environment = process.env.NODE_ENV || 'development';
    console.log(`🔧 Loading configuration for environment: ${environment}`);

    // Use the app configuration directly
    const config = await appConfig();
    const configService = new ConfigService(config);

    const dataSourceOptions = createDataSourceOptions(configService, environment);
    const dataSource = new DataSource(dataSourceOptions);

    return { dataSource, configService, environment };
}

interface MigrationInfo {
    name: string;
    timestamp: string;
    executed: boolean;
    executedAt?: Date;
}

class MigrationCLI {
    private dataSource: DataSource;

    constructor(dataSource: DataSource) {
        this.dataSource = dataSource;
    }

    async connect(): Promise<void> {
        if (!this.dataSource.isInitialized) {
            const options = this.dataSource.options as any;
            console.log(`🔌 Connecting to database at ${options.host}:${options.port}...`);
            try {
                await this.dataSource.initialize();
                console.log('✅ Connected to database');
            } catch (error) {
                console.error('❌ Database connection failed:');
                console.error(`   Host: ${options.host}`);
                console.error(`   Port: ${options.port}`);
                console.error(`   Database: ${options.database}`);
                console.error(`   Error: ${(error as Error).message}`);
                throw error;
            }
        }
    }

    async disconnect(): Promise<void> {
        if (this.dataSource.isInitialized) {
            await this.dataSource.destroy();
            console.log('✅ Disconnected from database');
        }
    }

    async createMigration(name: string): Promise<void> {
        const timestamp = new Date().toISOString().replace(/[-:T]/g, '').split('.')[0];
        const fileName = `${timestamp}-${name}.ts`;
        const generatedDir = path.join(__dirname, 'generated');
        const filePath = path.join(generatedDir, fileName);

        if (!fs.existsSync(generatedDir)) {
            fs.mkdirSync(generatedDir, { recursive: true });
        }

        const migrationTemplate = `import { MigrationInterface, QueryRunner } from 'typeorm';

export class ${this.toPascalCase(name)}${timestamp} implements MigrationInterface {
    name = '${name}${timestamp}';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add your migration logic here
        // Example:
        // await queryRunner.query(\`CREATE TABLE "new_table" ("id" SERIAL NOT NULL, CONSTRAINT "PK_new_table" PRIMARY KEY ("id"))\`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Add your rollback logic here
        // Example:
        // await queryRunner.query(\`DROP TABLE "new_table"\`);
    }
}
`;

        fs.writeFileSync(filePath, migrationTemplate);
        console.log(`✅ Created migration: ${fileName}`);
        console.log(`📁 Location: ${filePath}`);
    }

    async runMigrations(): Promise<void> {
        await this.connect();
        console.log('🔄 Running pending migrations...');
        const migrations = await this.dataSource.runMigrations();

        if (migrations.length === 0) {
            console.log('✅ No pending migrations found.');
        } else {
            console.log(`✅ Successfully ran ${migrations.length} migrations:`);
            migrations.forEach((m) => console.log(`  - ${m.name}`));
        }
    }

    async rollback(steps: number): Promise<void> {
        await this.connect();
        console.log(`🔄 Rolling back last ${steps} migration(s)...`);

        for (let i = 0; i < steps; i++) {
            await this.dataSource.undoLastMigration();
        }

        console.log(`✅ Successfully rolled back ${steps} migration(s).`);
    }

    async showStatus(): Promise<void> {
        await this.connect();
        const executedMigrations = await this.getExecutedMigrations();
        const pendingMigrations = await this.getPendingMigrations();

        console.log('\n📊 Migration Status');
        console.log('==================');

        if (executedMigrations.length > 0) {
            console.log('\n✅ Executed Migrations:');
            executedMigrations.forEach((m) => {
                console.log(`  - ${m.name}`);
            });
        } else {
            console.log('\n- No executed migrations found.');
        }

        if (pendingMigrations.length > 0) {
            console.log('\n⏳ Pending Migrations:');
            pendingMigrations.forEach((m) => {
                console.log(`  - ${m.name}`);
            });
        } else {
            console.log('\n- No pending migrations.');
        }
        console.log('\n');
    }

    private async getExecutedMigrations(): Promise<MigrationInfo[]> {
        // Get executed migrations from the database using TypeORM's migration table
        try {
            const executedMigrations = await this.dataSource.query(
                'SELECT * FROM migration_history ORDER BY timestamp DESC',
            );
            return executedMigrations.map((migration: any) => ({
                name: migration.name,
                timestamp: migration.timestamp.toString(),
                executed: true,
                executedAt: new Date(migration.timestamp),
            }));
        } catch (error) {
            // If migrations table doesn't exist yet, return empty array
            return [];
        }
    }

    private extractTimestampFromName(name: string): string {
        const match = name.match(/(\d{14})/);
        return match ? match[1] : '';
    }

    private async getPendingMigrations(): Promise<MigrationInfo[]> {
        const executedMigrationNames = new Set((await this.getExecutedMigrations()).map((m) => m.name));
        return this.getMigrationFiles().filter((file) => !executedMigrationNames.has(file.name));
    }

    private getMigrationFiles(): MigrationInfo[] {
        const migrationsDir = path.join(__dirname, 'generated');
        if (!fs.existsSync(migrationsDir)) return [];

        return fs
            .readdirSync(migrationsDir)
            .filter((file) => file.endsWith('.ts'))
            .sort()
            .map((file) => {
                const match = file.match(/^(\d{14})-(.+)\.ts$/);
                if (match) {
                    return {
                        name: this.toPascalCase(match[2]) + match[1],
                        timestamp: match[1],
                        executed: false,
                    };
                }
                return null;
            })
            .filter((m): m is MigrationInfo => m !== null);
    }

    private toPascalCase(str: string): string {
        return str.replace(/(?:^|[-_])(\w)/g, (_, c) => c.toUpperCase());
    }
}

// Wrapper to handle execution and cleanup
async function runCommand(action: (cli: MigrationCLI, options?: any) => Promise<void>, options?: any) {
    let dataSource: DataSource | undefined;
    try {
        const config = await loadConfiguration();
        dataSource = config.dataSource;
        const cli = new MigrationCLI(dataSource);
        await action(cli, options);
    } catch (error) {
        console.error('\n❌ An error occurred:', error.message);
        process.exit(1);
    } finally {
        if (dataSource?.isInitialized) {
            await dataSource.destroy();
        }
    }
}

program.name('migration-cli').description('Database migration management tool').version('1.0.0');

program
    .command('create <name>')
    .description('Create a new migration file')
    .action((name: string) => runCommand((cli) => cli.createMigration(name)));

program
    .command('run')
    .description('Run all pending migrations')
    .action(() => runCommand((cli) => cli.runMigrations()));

program
    .command('rollback')
    .description('Rollback the last executed migration(s)')
    .option('-s, --steps <number>', 'Number of migrations to roll back', '1')
    .action((options) => runCommand((cli) => cli.rollback(parseInt(options.steps, 10))));

program
    .command('status')
    .description('Show the status of all migrations')
    .action(() => runCommand((cli) => cli.showStatus()));

program
    .command('backup')
    .description('Create a backup of the current database')
    .option('-d, --description <text>', 'Optional description for the backup file name')
    .action(async (options) => {
        let dataSource: DataSource | undefined;
        try {
            const config = await loadConfiguration();
            dataSource = config.dataSource;
            await createBackup(dataSource.options, options.description);
        } catch (error) {
            console.error('\n❌ An error occurred during backup:', error.message);
            process.exit(1);
        } finally {
            if (dataSource?.isInitialized) {
                await dataSource.destroy();
            }
        }
    });

program.parse(process.argv);

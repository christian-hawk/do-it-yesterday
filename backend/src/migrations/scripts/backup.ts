import * as fs from 'node:fs';
import * as path from 'node:path';
import { execSync } from 'node:child_process';
import { DataSourceOptions } from 'typeorm';
import { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';

const BACKUP_PATH = process.env.NODE_ENV === 'production' ? '/var/backups/qc/migrations' : './backups/migrations';

/**
 * Builds the pg_dump command string.
 * @param config - The DataSourceOptions for the database.
 * @param outputPath - The full path for the output .sql file.
 * @returns A string containing the pg_dump command.
 */
function buildPgDumpCommand(config: DataSourceOptions, outputPath: string): string {
    const pgConfig = config as PostgresConnectionOptions;
    const host = pgConfig.host || 'localhost';
    const port = pgConfig.port || 5432;
    const username = pgConfig.username || 'postgres';
    const database = pgConfig.database;

    // Use an environment variable for the password to avoid warnings
    process.env.PGPASSWORD = pgConfig.password as string;

    let command = `pg_dump`;
    command += ` --host=${host}`;
    command += ` --port=${port}`;
    command += ` --username=${username}`;
    command += ` --dbname=${database}`;
    command += ` --verbose`;
    command += ` --clean`;
    command += ` --if-exists`;
    command += ` -F p`; // Plain-text format
    command += ` --file="${outputPath}"`;

    return command;
}

/**
 * Creates a backup of the database specified in the DataSourceOptions.
 * @param dataSourceOptions - The configuration for the database connection.
 * @param description - An optional description to include in the backup filename.
 */
export async function createBackup(dataSourceOptions: DataSourceOptions, description?: string): Promise<void> {
    const timestamp = new Date()
        .toISOString()
        .replace(/[-:T.]/g, '')
        .slice(0, 14);
    const descSuffix = description ? `-${description.replace(/[^a-zA-Z0-9]/g, '-')}` : '';
    const backupFileName = `backup-${timestamp}${descSuffix}.sql`;
    const backupFilePath = path.join(BACKUP_PATH, backupFileName);

    if (!fs.existsSync(BACKUP_PATH)) {
        fs.mkdirSync(BACKUP_PATH, { recursive: true });
    }

    try {
        const pgDumpCommand = buildPgDumpCommand(dataSourceOptions, backupFilePath);
        console.log(`🔄 Creating database backup...`);
        console.log(`   File: ${backupFileName}`);

        execSync(pgDumpCommand, { stdio: 'inherit' });

        console.log(`✅ Backup created successfully!`);
        console.log(`   Location: ${backupFilePath}`);
    } catch (error) {
        console.error('❌ Backup failed:', error.message);
        throw error;
    } finally {
        // Clean up the environment variable
        delete process.env.PGPASSWORD;
    }
}

/**
 * Restores a backup to the database. (Note: This is a placeholder and should be expanded with care)
 * @param dataSourceOptions - The configuration for the database connection.
 * @param backupFilePath - The path to the .sql backup file.
 */
export async function restoreBackup(dataSourceOptions: DataSourceOptions, backupFilePath: string): Promise<void> {
    // Implementation for restore would go here, using a similar pattern with `psql`.
    console.log(`Restore functionality for ${backupFilePath} is not yet fully implemented.`);
}

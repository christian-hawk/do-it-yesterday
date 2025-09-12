import { DataSourceOptions } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import * as fs from 'node:fs';
import { ConfigKey } from '@qc/core/enums';

/**
 * Finds the path to the SSL certificate bundle.
 * @returns The path to the certificate file, or an empty string if not found.
 */
function getSslCertPath(): string {
    const certPaths = ['./cert/eu-central-1-bundle.pem', './backend/cert/eu-central-1-bundle.pem'];
    for (const path of certPaths) {
        if (fs.existsSync(path)) {
            return path;
        }
    }
    return '';
}

/**
 * Creates the TypeORM DataSource options based on the application configuration.
 * This is the single source of truth for the database connection used by the CLI and the app.
 * @param configService - The NestJS ConfigService instance.
 * @param environment - The current node environment (e.g., 'development', 'production').
 * @returns A DataSourceOptions object for TypeORM.
 */
export function createDataSourceOptions(configService: ConfigService, environment: string): DataSourceOptions {
    const isProduction = environment === 'production';
    const certPath = getSslCertPath();

    // Get database configuration values with validation
    const dbHost = configService.get<string>(ConfigKey.DB_HOST);
    const dbPort = configService.get<number>(ConfigKey.DB_PORT);
    const dbUsername = configService.get<string>(ConfigKey.DB_USERNAME);
    const dbPassword = configService.get<string>(ConfigKey.DB_PASSWORD);
    const dbDatabase = configService.get<string>(ConfigKey.DB_DATABASE);

    // Validate required database configuration
    if (!dbHost || !dbPort || !dbUsername || !dbPassword || !dbDatabase) {
        console.error('Missing required database configuration:');
        console.error(`DB_HOST: ${dbHost ? '✓' : '✗'}`);
        console.error(`DB_PORT: ${dbPort ? '✓' : '✗'}`);
        console.error(`DB_USERNAME: ${dbUsername ? '✓' : '✗'}`);
        console.error(`DB_PASSWORD: ${dbPassword ? '✓' : '✗'}`);
        console.error(`DB_DATABASE: ${dbDatabase ? '✓' : '✗'}`);
        throw new Error('Database configuration is incomplete. Please check your environment variables.');
    }

    // Ensure password is a string
    const passwordString = String(dbPassword);

    const baseConfig: Partial<DataSourceOptions> = {
        type: 'postgres',
        host: dbHost,
        port: dbPort,
        username: dbUsername,
        password: passwordString,
        database: dbDatabase,
        migrationsTableName: 'migration_history',
        namingStrategy: new SnakeNamingStrategy(),
        synchronize: false, // Should always be false for migrations
    };

    if (isProduction) {
        return {
            ...baseConfig,
            entities: [], // Don't load entities for migrations CLI
            migrations: ['dist/migrations/generated/*.js'], // For production builds
            logging: false,
            ssl: certPath
                ? {
                      rejectUnauthorized: true,
                      ca: fs.readFileSync(certPath).toString(),
                  }
                : false,
        } as DataSourceOptions;
    } else {
        // Development or other environments
        return {
            ...baseConfig,
            entities: [], // Don't load entities for migrations CLI
            migrations: ['src/migrations/generated/*.ts'], // For ts-node
            logging: ['query', 'error'],
        } as DataSourceOptions;
    }
}

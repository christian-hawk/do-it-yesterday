import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ClsModule } from 'nestjs-cls';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as fs from 'node:fs';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UserEntity } from './modules/users/entities/user.entity';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule, userRulesProvider } from './modules/users/users.module';
import { CommonModule } from './modules/common/common.module';
import { AdminModule } from './modules/admin/admin.module';
import { EventsModule } from './modules/events/events.module';
import { ContactsModule } from './modules/contacts';
import { OrganizationsModule } from './modules/organizations';
import { ProductsModule } from './modules/products';
import { ConfirmatoryTestingModule } from '@qc/modules/confirmatory-testing';
import { CaslModule } from '@qc/modules/casl/casl.module';
import appConfig from './core/config/app.config';
import { AppThrottlerModule } from './core/throttler/throttler.module';
import { ConfigKey } from '@qc/core/enums';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ClientInformationRecordsModule } from '@qc/modules/client-information-records';
import { WarehousesModule } from './modules/warehouses/warehouses.module';
import { SopsModule } from './modules/sops/sops.module';
import { NotificationsModule } from '@qc/modules/notifications';
import { RbacModule } from './modules/rbac/rbac.module';
import { AuditModule } from './modules/audit/audit.module';
import { ShipmentsModule } from './modules/shipments/shipments.module';
import { SystemMetricsModule } from './modules/system-metrics/system-metrics.module';
import { DocumentComparisonModule } from './modules/document-comparison/document-comparison.module';
import { JobLogsModule } from './modules/job-logs/job-logs.module';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
            envFilePath: '.env',
            load: [appConfig],
        }),
        TypeOrmModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => {
                const certPaths = ['./cert/eu-central-1-bundle.pem', './backend/cert/eu-central-1-bundle.pem'];
                let certPath = '';
                for (const path of certPaths) {
                    if (fs.existsSync(path)) {
                        certPath = path;
                        break;
                    }
                }

                const isProduction =
                    configService.get<string>(ConfigKey.NODE_ENV) === 'production' ||
                    process.env.NODE_ENV === 'production';

                return {
                    type: 'postgres',
                    host: configService.get<string>(ConfigKey.DB_HOST),
                    port: configService.get<number>(ConfigKey.DB_PORT),
                    username: configService.get<string>(ConfigKey.DB_USERNAME),
                    password: configService.get<string>(ConfigKey.DB_PASSWORD),
                    database: configService.get<string>(ConfigKey.DB_DATABASE),
                    entities: [UserEntity],
                    synchronize: false, // Disabled for production safety - use migrations instead
                    autoLoadEntities: true,
                    migrations: ['dist/migrations/generated/*.js'],
                    migrationsRun: false, // Manual migration control
                    migrationsTableName: 'migration_history',
                    namingStrategy: new SnakeNamingStrategy(),
                    ssl: isProduction
                        ? {
                              require: true,
                              rejectUnauthorized: true,
                              ca: fs.readFileSync(certPath).toString(),
                          }
                        : false,
                };
            },
        }),
        ScheduleModule.forRoot(),
        EventEmitterModule.forRoot(),
        AppThrottlerModule,
        ClsModule.forRoot({
            global: true,
            middleware: {
                mount: true,
                generateId: true,
            },
        }),
        CaslModule.forRoot([userRulesProvider]),
        CommonModule,
        AuthModule,
        UsersModule,
        AdminModule,
        EventsModule,
        ContactsModule,
        OrganizationsModule,
        ProductsModule,
        ConfirmatoryTestingModule,
        WarehousesModule,
        SopsModule,
        ClientInformationRecordsModule,
        NotificationsModule,
        RbacModule,
        AuditModule,
        ShipmentsModule,
        SystemMetricsModule,
        DocumentComparisonModule,
        JobLogsModule,
    ],
    controllers: [AppController],
    providers: [
        AppService,
        {
            provide: APP_GUARD,
            useClass: ThrottlerGuard,
        },
    ],
})
export class AppModule {}

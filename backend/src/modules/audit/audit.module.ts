import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditLogEntity } from './entities';
import { AuditLogRepository } from './repositories';
import { AuditLogService } from './services';
import { AuditLogListener } from './listeners';
import { AuditInterceptor } from './interceptors';
import { AuditLogController } from './controllers/audit-log.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([AuditLogEntity]),
        forwardRef(() => AuthModule), // For UserAgentService dependency
    ],
    controllers: [AuditLogController],
    providers: [
        AuditLogRepository,
        AuditLogService,
        AuditLogListener,
        {
            provide: APP_INTERCEPTOR,
            useClass: AuditInterceptor,
        },
    ],
    exports: [AuditLogService],
})
export class AuditModule {}

import { forwardRef, Global, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsModule } from '@qc/modules/events/events.module';
import { NotificationsModule } from '@qc/modules/notifications';
import { UsersModule } from '@qc/modules/users';
import { AuthController, ChallengeController, DevicesController, MfaMethodsController } from './controllers';
import { AuthLogEntity, DeviceEntity, MfaEntity, PasswordHistoryEntity, UserAgentEntity } from './entities';
import {
    AuthLogRepository,
    DeviceRepository,
    MfaRepository,
    PasswordHistoryRepository,
    UserAgentRepository,
} from './repositories';
import {
    AuthLogService,
    AuthService,
    ChallengeService,
    DeviceService,
    MfaService,
    PasswordHistoryService,
    PasswordHashingService,
    PasswordService,
    TokenService,
    UserAgentService,
} from './services';
import { JwtRefreshStrategy, JwtStrategy, LocalStrategy } from './strategies';

@Global()
@Module({
    imports: [
        TypeOrmModule.forFeature([DeviceEntity, MfaEntity, PasswordHistoryEntity, UserAgentEntity, AuthLogEntity]),
        forwardRef(() => UsersModule),
        PassportModule.register({ defaultStrategy: 'jwt' }),
        EventEmitterModule,
        EventsModule,
        NotificationsModule,
    ],
    controllers: [AuthController, MfaMethodsController, DevicesController, ChallengeController],
    providers: [
        AuthService,
        MfaService,
        DeviceService,
        PasswordService,
        PasswordHistoryService,
        PasswordHashingService,
        ChallengeService,
        AuthLogService,
        UserAgentService,
        TokenService,
        LocalStrategy,
        JwtStrategy,
        JwtRefreshStrategy,
        DeviceRepository,
        MfaRepository,
        PasswordHistoryRepository,
        UserAgentRepository,
        AuthLogRepository,
    ],
    exports: [PasswordHistoryService, PasswordService, PasswordHashingService, UserAgentService, MfaService],
})
export class AuthModule {}

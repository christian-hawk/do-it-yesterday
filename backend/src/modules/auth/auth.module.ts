import { forwardRef, Module, Global } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsModule } from '@qc/modules/events/events.module';
import { UsersModule } from '@qc/modules/users';
import { AuthController, MfaMethodsController, DevicesController, ChallengeController } from './controllers';
import { DeviceEntity, MfaEntity, PasswordHistoryEntity, UserAgentEntity, AuthLogEntity } from './entities';
import {
    DeviceRepository,
    MfaRepository,
    PasswordHistoryRepository,
    UserAgentRepository,
    AuthLogRepository,
} from './repositories';
import {
    AuthService,
    DeviceService,
    MfaService,
    PasswordService,
    PasswordHistoryService,
    ChallengeService,
    AuthLogService,
    UserAgentService,
    TokenService,
} from './services';
import { JwtRefreshStrategy, JwtStrategy, LocalStrategy } from './strategies';
import { EventEmitterModule } from '@nestjs/event-emitter';

@Global()
@Module({
    imports: [
        TypeOrmModule.forFeature([DeviceEntity, MfaEntity, PasswordHistoryEntity, UserAgentEntity, AuthLogEntity]),
        forwardRef(() => UsersModule),
        PassportModule.register({ defaultStrategy: 'jwt' }),
        EventEmitterModule,
        EventsModule,
    ],
    controllers: [AuthController, MfaMethodsController, DevicesController, ChallengeController],
    providers: [
        AuthService,
        MfaService,
        DeviceService,
        PasswordService,
        PasswordHistoryService,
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
    exports: [PasswordHistoryService],
})
export class AuthModule {}

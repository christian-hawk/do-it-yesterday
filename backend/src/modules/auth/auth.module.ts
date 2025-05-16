import { forwardRef, Module, Global } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '@qc/modules/users';
import { AuthController, MfaMethodsController, DevicesController, ChallengeController } from './controllers';
import { DeviceEntity, MfaEntity, PasswordHistoryEntity, UserAgentEntity } from './entities';
import { DeviceRepository, MfaRepository, PasswordHistoryRepository, UserAgentRepository } from './repositories';
import { AuthService, DeviceService, MfaService, PasswordPolicyService, ChallengeService } from './services';
import { JwtRefreshStrategy, JwtStrategy, LocalStrategy } from './strategies';
import { EventEmitterModule } from '@nestjs/event-emitter';

@Global()
@Module({
    imports: [
        TypeOrmModule.forFeature([DeviceEntity, MfaEntity, PasswordHistoryEntity, UserAgentEntity]),
        forwardRef(() => UsersModule),
        PassportModule.register({ defaultStrategy: 'jwt' }),
        EventEmitterModule,
    ],
    controllers: [AuthController, MfaMethodsController, DevicesController, ChallengeController],
    providers: [
        AuthService,
        MfaService,
        DeviceService,
        PasswordPolicyService,
        ChallengeService,
        LocalStrategy,
        JwtStrategy,
        JwtRefreshStrategy,
        DeviceRepository,
        MfaRepository,
        PasswordHistoryRepository,
        UserAgentRepository,
    ],
    exports: [AuthService, PasswordPolicyService, JwtStrategy, JwtRefreshStrategy, LocalStrategy, PassportModule],
})
export class AuthModule {}

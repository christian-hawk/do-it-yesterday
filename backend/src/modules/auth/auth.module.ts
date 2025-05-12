import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '@qc/modules/users';
import { AuthController, MfaMethodsController, DevicesController, ChallengeController } from './controllers';
import { DeviceEntity, MfaEntity, PasswordHistoryEntity } from './entities';
import { DeviceRepository, MfaRepository, PasswordHistoryRepository } from './repositories';
import { AuthService, DeviceService, MfaService, PasswordPolicyService } from './services';
import { JwtRefreshStrategy, JwtStrategy, LocalStrategy } from './strategies';

@Module({
    imports: [
        TypeOrmModule.forFeature([DeviceEntity, MfaEntity, PasswordHistoryEntity]),
        UsersModule,
        PassportModule.register({ defaultStrategy: 'jwt' }),
    ],
    controllers: [AuthController, MfaMethodsController, DevicesController, ChallengeController],
    providers: [
        AuthService,
        MfaService,
        DeviceService,
        PasswordPolicyService,
        LocalStrategy,
        JwtStrategy,
        JwtRefreshStrategy,
        DeviceRepository,
        MfaRepository,
        PasswordHistoryRepository,
    ],
    exports: [AuthService],
})
export class AuthModule {}

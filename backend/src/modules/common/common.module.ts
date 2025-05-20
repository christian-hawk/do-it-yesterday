import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ConfigKey } from '@qc/core/enums';
import { JWTService, HelpersService } from './services';

@Global()
@Module({
    imports: [
        JwtModule.registerAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => ({
                secret: configService.get(ConfigKey.SECRET),
                signOptions: {
                    expiresIn: configService.get(ConfigKey.JWT_ACCESS_EXPIRATION),
                },
            }),
        }),
    ],
    providers: [JWTService, HelpersService],
    exports: [JWTService, JwtModule, HelpersService],
})
export class CommonModule {}

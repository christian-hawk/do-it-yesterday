import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { HttpModule } from '@nestjs/axios';
import { ConfigKey } from '@qc/core/enums';
import { JWTService, HelpersService, S3Service } from './services';

@Global()
@Module({
    imports: [
        JwtModule.registerAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => ({
                secret: configService.get(ConfigKey.SECRET),
            }),
        }),
        HttpModule,
    ],
    providers: [JWTService, HelpersService, S3Service],
    exports: [JWTService, JwtModule, HelpersService, S3Service],
})
export class CommonModule {}

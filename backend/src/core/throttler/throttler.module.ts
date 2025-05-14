import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { IpWhitelistMiddleware } from './ip-whitelist.middleware';
import { Request } from 'express';

@Module({
    imports: [
        ThrottlerModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (config: ConfigService) => [
                {
                    ttl: config.get('throttler.ttl', 60),
                    limit: config.get('throttler.limit', 10),
                    skipIf: (context) => {
                        const request = context.switchToHttp().getRequest<Request & { throttlingSkip?: boolean }>();
                        return Boolean(request.throttlingSkip);
                    },
                },
            ],
        }),
    ],
    providers: [
        {
            provide: APP_GUARD,
            useClass: ThrottlerGuard,
        },
        IpWhitelistMiddleware,
    ],
    exports: [IpWhitelistMiddleware],
})
export class AppThrottlerModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        consumer.apply(IpWhitelistMiddleware).forRoutes('*');
    }
}

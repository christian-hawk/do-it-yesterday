import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TwilioService } from './services/twilio.service';
import { LoopsService } from './services/loops.service';
import {
    NotificationService,
    SqsProducerService,
    SqsConsumerService,
    WebSocketManagerService,
    NotificationDeliveryService,
} from './services';
import { NotificationEntity, NotificationPreferenceEntity, NotificationSecurityEventEntity } from './entities';
import { NotificationRepository, NotificationPreferenceRepository, SecurityEventRepository } from './repositories';
import { NotificationsController } from './notifications.controller';
import { NotificationsGateway } from './notifications.gateway';
import { WsJwtGuard } from './guards/ws-jwt.guard';
import { ConfigKey } from '@qc/core/enums';

@Module({
    imports: [
        TypeOrmModule.forFeature([NotificationEntity, NotificationPreferenceEntity, NotificationSecurityEventEntity]),
        JwtModule.registerAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => ({
                secret: configService.get<string>(ConfigKey.SECRET),
            }),
        }),
    ],
    providers: [
        // Services
        NotificationService,
        SqsProducerService,
        SqsConsumerService,
        WebSocketManagerService,
        NotificationDeliveryService,
        TwilioService,
        LoopsService,

        // Repositories
        NotificationRepository,
        NotificationPreferenceRepository,
        SecurityEventRepository,

        // Guards
        WsJwtGuard,

        // Gateway
        NotificationsGateway,
    ],
    controllers: [NotificationsController],
    exports: [
        NotificationService, // Export for other modules to use
        NotificationDeliveryService,
        WebSocketManagerService,
        TwilioService,
        LoopsService,
    ],
})
export class NotificationsModule {}

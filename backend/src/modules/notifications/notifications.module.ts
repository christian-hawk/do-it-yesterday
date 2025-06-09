import { Module } from '@nestjs/common';
import { TwilioService } from './services/twilio.service';

@Module({
    providers: [TwilioService],
    exports: [TwilioService],
})
export class NotificationsModule {}

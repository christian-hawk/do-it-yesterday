import { Module } from '@nestjs/common';
import { TwilioService } from './services/twilio.service';
import { LoopsService } from './services/loops.service';

@Module({
    providers: [TwilioService, LoopsService],
    exports: [TwilioService, LoopsService],
})
export class NotificationsModule {}

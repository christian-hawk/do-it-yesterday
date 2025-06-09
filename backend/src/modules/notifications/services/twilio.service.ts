import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Twilio } from 'twilio';
import { ConfigKey } from 'src/core/enums';

@Injectable()
export class TwilioService {
    private readonly logger = new Logger(TwilioService.name);
    private readonly client: Twilio | null;
    private readonly verifyServiceSid: string;

    constructor(private readonly configService: ConfigService) {
        const accountSid = this.configService.get<string>(ConfigKey.TWILIO_ACCOUNT_SID);
        const authToken = this.configService.get<string>(ConfigKey.TWILIO_AUTH_TOKEN);
        this.verifyServiceSid = this.configService.get<string>(ConfigKey.TWILIO_VERIFY_SERVICE_SID) || '';

        if (!accountSid || !authToken || !this.verifyServiceSid) {
            this.logger.warn('Twilio credentials not configured. SMS functionality will be disabled.');
            this.client = null;
            return;
        }

        this.client = new Twilio(accountSid, authToken);
        this.logger.log('Twilio Verify service initialized successfully');
    }

    async sendVerificationCode(phoneNumber: string): Promise<boolean> {
        if (!this.client) {
            this.logger.error('Twilio client not initialized. Cannot send verification code.');
            console.log(`[MOCK SMS] Verification code sent to: ${phoneNumber}`);
            return false;
        }

        try {
            const verification = await this.client.verify.v2.services(this.verifyServiceSid).verifications.create({
                to: phoneNumber,
                channel: 'sms',
            });

            this.logger.log(`Verification code sent successfully to ${phoneNumber}. Status: ${verification.status}`);
            return verification.status === 'pending';
        } catch (error) {
            this.logger.error(`Failed to send verification code to ${phoneNumber}:`, error);
            console.log(`[FALLBACK SMS] Verification code for: ${phoneNumber}`);
            return false;
        }
    }

    async verifyCode(phoneNumber: string, code: string): Promise<boolean> {
        if (!this.client) {
            this.logger.error('Twilio client not initialized. Cannot verify code.');
            return false;
        }

        try {
            const verificationCheck = await this.client.verify.v2
                .services(this.verifyServiceSid)
                .verificationChecks.create({
                    to: phoneNumber,
                    code: code,
                });

            this.logger.log(`Code verification for ${phoneNumber}. Status: ${verificationCheck.status}`);
            return verificationCheck.status === 'approved';
        } catch (error) {
            this.logger.error(`Failed to verify code for ${phoneNumber}:`, error);
            return false;
        }
    }
}

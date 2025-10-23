import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Twilio } from 'twilio';
import { ConfigKey } from 'src/core/enums';

@Injectable()
export class TwilioService {
    private readonly logger = new Logger(TwilioService.name);
    private readonly client: Twilio | null;
    private readonly verifyServiceSid: string;
    private readonly fromNumber: string;
    private readonly enabled: boolean;

    constructor(private readonly configService: ConfigService) {
        const accountSid = this.configService.get<string>(ConfigKey.TWILIO_ACCOUNT_SID);
        const authToken = this.configService.get<string>(ConfigKey.TWILIO_AUTH_TOKEN);
        this.verifyServiceSid = this.configService.get<string>(ConfigKey.TWILIO_VERIFY_SERVICE_SID) || '';
        this.fromNumber = this.configService.get<string>(ConfigKey.TWILIO_FROM_NUMBER) || '';
        this.enabled = this.configService.get<string>(ConfigKey.TWILIO_ENABLED) === 'true';

        if (!accountSid || !authToken) {
            this.logger.warn('Twilio credentials not configured. SMS functionality will be disabled.');
            this.client = null;
            return;
        }

        this.client = new Twilio(accountSid, authToken);
        this.logger.log('Twilio service initialized successfully');
    }

    async sendVerificationCode(phoneNumber: string): Promise<boolean> {
        if (!this.client) {
            this.logger.error('Twilio client not initialized. Cannot send verification code.');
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

    /**
     * Sends an SMS notification via Twilio.
     *
     * @param phoneNumber - Recipient's phone number in E.164 format (e.g., +14155551234)
     * @param message - SMS message content (max 160 characters for single message)
     * @param priority - Notification priority (urgent messages logged differently)
     * @returns Promise<boolean> - true if sent successfully, false otherwise
     */
    async sendSMS(phoneNumber: string, message: string, priority: string): Promise<boolean> {
        if (!this.client || !this.enabled) {
            this.logger.warn('Twilio not configured or disabled, SMS not sent');
            return false;
        }

        if (!this.fromNumber) {
            this.logger.error('Twilio from number not configured');
            return false;
        }

        try {
            const messageResponse = await this.client.messages.create({
                body: message,
                from: this.fromNumber,
                to: phoneNumber,
            });

            this.logger.log(`SMS sent successfully via Twilio to ${phoneNumber}`, {
                messageSid: messageResponse.sid,
                status: messageResponse.status,
                priority,
            });
            return true;
        } catch (error) {
            this.logger.error(`Failed to send SMS via Twilio: ${error.message}`, {
                phoneNumber,
                error: error.stack,
            });
            return false;
        }
    }

    /**
     * Formats a notification message for SMS delivery.
     * Truncates long messages to fit SMS character limits.
     *
     * @param title - Notification title
     * @param message - Notification message
     * @param actionUrl - Optional action URL
     * @returns string - Formatted SMS message
     */
    formatSMSMessage(title: string, message: string, actionUrl?: string): string {
        const maxLength = 160;
        let smsText = `${title}: ${message}`;

        if (actionUrl) {
            smsText += ` - ${actionUrl}`;
        }

        // Truncate if too long
        if (smsText.length > maxLength) {
            smsText = smsText.substring(0, maxLength - 3) + '...';
        }

        return smsText;
    }
}

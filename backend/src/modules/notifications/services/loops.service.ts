import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConfigKey } from 'src/core/enums';

interface LoopsEmailAttachment {
    filename: string;
    contentType: string;
    data: string;
}

@Injectable()
export class LoopsService {
    private readonly logger = new Logger(LoopsService.name);
    private readonly apiKey: string;
    private readonly baseUrl = 'https://app.loops.so/api/v1';

    constructor(private readonly configService: ConfigService) {
        this.apiKey = this.configService.get<string>(ConfigKey.LOOPS_API_KEY) || '';

        if (!this.apiKey) {
            this.logger.warn('Loops API key not configured. Email functionality will be disabled.');
            return;
        }

        this.logger.log('Loops email service initialized successfully');
    }

    async sendTransactionalEmail(
        templateId: string,
        email: string,
        dataVariables: Record<string, any>,
        attachments?: LoopsEmailAttachment[],
    ): Promise<boolean> {
        if (!this.apiKey) {
            this.logger.error('Loops API key not configured. Cannot send email.');
            console.log(`[MOCK EMAIL] Template: ${templateId}, To: ${email}, Data:`, dataVariables);
            return false;
        }

        if (!templateId) {
            this.logger.error('Template ID not configured. Cannot send email.');
            console.log(`[MOCK EMAIL] Template: ${templateId}, To: ${email}, Data:`, dataVariables);
            return false;
        }

        try {
            const response = await fetch(`${this.baseUrl}/transactional`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    transactionalId: templateId,
                    email,
                    dataVariables,
                    attachments: attachments && attachments.length > 0 ? attachments : undefined,
                }),
            });

            if (!response.ok) {
                const errorText = await response.text();
                this.logger.error(`Failed to send email to ${email}: ${response.status} - ${errorText}`);
                console.log(`[FALLBACK EMAIL] Template: ${templateId}, To: ${email}, Data:`, dataVariables);
                return false;
            }

            this.logger.log(`Email sent successfully to ${email} using template ${templateId}`);
            return true;
        } catch (error) {
            this.logger.error(`Failed to send email to ${email}:`, error);
            console.log(`[FALLBACK EMAIL] Template: ${templateId}, To: ${email}, Data:`, dataVariables);
            return false;
        }
    }
}

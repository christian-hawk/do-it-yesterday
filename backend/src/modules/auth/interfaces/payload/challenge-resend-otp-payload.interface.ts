import { Request } from 'express';

export interface ChallengeResendOtpPayload {
    userId: string;
    token: string;
    req: Request;
}

import { Request } from 'express';

export interface ChallengeVerifyOtpPayload {
    userId: string;
    token: string;
    code: string;
    req: Request;
}

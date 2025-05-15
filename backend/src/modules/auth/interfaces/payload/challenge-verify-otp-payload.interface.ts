import { Request } from 'express';

export interface ChallengeVerifyOTPPayload {
    userId: string;
    token: string;
    code: string;
    req: Request;
}

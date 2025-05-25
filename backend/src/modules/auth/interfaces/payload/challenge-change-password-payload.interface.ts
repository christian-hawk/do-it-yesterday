import { Request } from 'express';

export interface ChallengeChangePasswordPayload {
    userId: string;
    token: string;
    newPassword: string;
    confirmPassword: string;
    req: Request;
}

import { Request } from 'express';

export interface ProcessNextChallengePayload {
    userId: string;
    token: string | null;
    rememberMe?: boolean;
    req: Request;
    passwordChangeRequired?: boolean;
}

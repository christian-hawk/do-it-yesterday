import { Request } from 'express';

export interface VerifyMFAPayload {
    userId: string;
    token: string;
    code: string;
    req: Request;
}

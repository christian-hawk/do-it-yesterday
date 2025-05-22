import { Request } from 'express';

export interface PasswordResetPayload {
    token: string;
    req: Request;
}

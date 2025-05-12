import { Request } from 'express';

export interface OtpVerifyPayloadInterface {
    userId: string;
    token: string;
    code: string;
    req: Request;
}

import { Request } from 'express';

export interface VerifyMFAMethodPayload {
    mfaMethodId: string;
    code: string;
    req?: Request;
}

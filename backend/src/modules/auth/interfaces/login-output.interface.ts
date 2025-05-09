import { MfaMethod } from './mfa.interface';

export interface loginOutput {
    requiresMfa: boolean;
    accessToken: string;
    refreshToken?: string;
    mfaMethods?: Pick<MfaMethod, 'id' | 'type' | 'identifier'>[];
}

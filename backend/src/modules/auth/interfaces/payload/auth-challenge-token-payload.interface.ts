export interface AuthChallengeTokenPayload {
    sub: string;
    mfaConfigured: boolean;
    mfaRequired: boolean;
    mfaVerified: boolean;
    mfaMethodId?: string;
    deviceVerified: boolean;
    passwordChangeRequired: boolean;
    exp?: number;
    iat?: number;
}

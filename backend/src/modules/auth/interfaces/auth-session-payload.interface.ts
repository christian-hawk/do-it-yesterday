export interface AuthSessionTokenPayload {
    sub: string;
    mfa_required: boolean;
    mfa_verified: boolean;
    device_verified: boolean;
}

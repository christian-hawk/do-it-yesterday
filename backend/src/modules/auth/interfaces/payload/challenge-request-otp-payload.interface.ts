export interface ChallengeRequestOTPPayload {
    userId: string;
    mfaMethodId: string;
    token: string;
}

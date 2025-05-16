export interface ChallengeRequestOtpPayload {
    userId: string;
    mfaMethodId: string;
    token: string;
}

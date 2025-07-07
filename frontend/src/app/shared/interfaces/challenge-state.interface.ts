import { ChallengeDto } from '@qc/shared/dto';

export interface ChallengeState {
    authChallengeToken?: string | null;
    challengeType?: string | null;
    challengeReason?: string | null;
    challengeDelivery?: string | null;
    otpAuthUri?: string;
    secretKey?: string;
    details?: {
        phoneNumber?: string;
    } | null;
    challenge?: ChallengeDto;
}

import { ChallengeDelivery, ChallengeReason, ChallengeType } from '@qc/shared/enums';

export interface Challenge {
    type: ChallengeType;
    reason: ChallengeReason;
    delivery: ChallengeDelivery | null;
    details?: {
        phoneNumber: string;
    };
}

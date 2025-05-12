import { ChallengeDelivery, ChallengeReason, ChallengeType } from '@qc/modules/auth/enums';

export interface Challenge {
    type: ChallengeType;
    reason: ChallengeReason;
    delivery: ChallengeDelivery | null;
}

import { Challenge } from '@qc/modules/auth/interfaces/challenge.interface';

export interface ChallengeOutput {
    authChallengeToken: string;
    challenge?: Challenge;
}

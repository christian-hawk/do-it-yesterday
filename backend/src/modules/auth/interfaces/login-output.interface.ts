import { Challenge } from '@qc/modules/auth/interfaces/challenge.interface';

export interface loginOutput {
    accessToken?: string;
    authChallengeToken?: string;
    refreshToken?: string;
    challenge?: Challenge;
}

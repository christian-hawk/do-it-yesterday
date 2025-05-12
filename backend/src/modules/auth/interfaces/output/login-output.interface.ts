import { Challenge } from '@qc/modules/auth/interfaces/challenge.interface';

export interface LoginOutput {
    accessToken?: string;
    authChallengeToken?: string;
    refreshToken?: string;
    challenge?: Challenge;
}

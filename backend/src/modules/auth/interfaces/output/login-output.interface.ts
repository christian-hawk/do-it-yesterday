import { Challenge } from '../../interfaces';

export interface LoginOutput {
    accessToken?: string;
    authChallengeToken?: string;
    refreshToken?: string;
    challenge?: Challenge;
}

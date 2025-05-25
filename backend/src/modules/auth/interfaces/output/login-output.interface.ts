import { ChallengeOutput } from '../../interfaces';

export interface LoginOutput extends Partial<ChallengeOutput> {
    accessToken?: string;
    refreshToken?: string;
}

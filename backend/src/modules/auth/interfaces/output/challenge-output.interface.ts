import { Challenge } from '../../interfaces';

export interface ChallengeOutput {
    authChallengeToken: string;
    challenge?: Challenge;
}

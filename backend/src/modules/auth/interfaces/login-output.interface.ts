import { Challenge } from '@qc/modules/auth/interfaces/challenge.interface';

export interface loginOutput {
    accessToken?: string;
    sessionToken?: string;
    refreshToken?: string;
    challenge?: Challenge;
}

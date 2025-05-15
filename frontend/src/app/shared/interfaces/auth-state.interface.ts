import { ChallengeState } from './challenge-state.interface';
import { AuthTokens } from './auth-tokens.interface';
import { User } from './user.interface';

export interface AuthState {
    user: User | null;
    tokens: AuthTokens | null;
    challenge: ChallengeState | null;
    isLoggedIn: boolean;
    isLoading: boolean;
    error: string | null;
    initialized: boolean;
}

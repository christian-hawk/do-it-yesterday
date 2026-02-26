import * as AuthSelectors from './auth.selectors';
import { AuthState } from '@/app/shared/interfaces';
import { createMockUser, createMockAuthState, createMockChallenge } from './testing/auth-test-helpers';

describe('Auth Selectors', () => {
    const featureKey = 'auth';

    function withAuthState(state: Partial<AuthState>) {
        return { [featureKey]: createMockAuthState(state) };
    }

    describe('selectAuthState', () => {
        it('should select the auth feature state', () => {
            const state = createMockAuthState();
            const result = AuthSelectors.selectAuthState({ [featureKey]: state });
            expect(result).toEqual(state);
        });
    });

    describe('selectUser', () => {
        it('should return user when set', () => {
            const user = createMockUser();
            const result = AuthSelectors.selectUser(withAuthState({ user }));
            expect(result).toEqual(user);
        });

        it('should return null when user is not set', () => {
            const result = AuthSelectors.selectUser(withAuthState({ user: null }));
            expect(result).toBeNull();
        });
    });

    describe('selectIsLoggedIn', () => {
        it('should return true when logged in', () => {
            const result = AuthSelectors.selectIsLoggedIn(withAuthState({ isLoggedIn: true }));
            expect(result).toBe(true);
        });

        it('should return false when not logged in', () => {
            const result = AuthSelectors.selectIsLoggedIn(withAuthState({ isLoggedIn: false }));
            expect(result).toBe(false);
        });
    });

    describe('selectIsLoading', () => {
        it('should return loading state', () => {
            const result = AuthSelectors.selectIsLoading(withAuthState({ isLoading: true }));
            expect(result).toBe(true);
        });
    });

    describe('selectAuthError', () => {
        it('should return the error', () => {
            const result = AuthSelectors.selectAuthError(withAuthState({ error: 'Something went wrong' }));
            expect(result).toBe('Something went wrong');
        });

        it('should return null when no error', () => {
            const result = AuthSelectors.selectAuthError(withAuthState({ error: null }));
            expect(result).toBeNull();
        });
    });

    describe('selectRefreshToken', () => {
        it('should return refresh token from tokens', () => {
            const result = AuthSelectors.selectRefreshToken(
                withAuthState({ tokens: { accessToken: 'at', refreshToken: 'rt' } }),
            );
            expect(result).toBe('rt');
        });

        it('should return undefined when tokens are null', () => {
            const result = AuthSelectors.selectRefreshToken(withAuthState({ tokens: null }));
            expect(result).toBeUndefined();
        });
    });

    describe('selectAuthChallengeToken', () => {
        it('should return the auth challenge token', () => {
            const result = AuthSelectors.selectAuthChallengeToken(
                withAuthState({ challenge: createMockChallenge({ authChallengeToken: 'ct-123' }) }),
            );
            expect(result).toBe('ct-123');
        });

        it('should return undefined when no challenge', () => {
            const result = AuthSelectors.selectAuthChallengeToken(withAuthState({ challenge: null }));
            expect(result).toBeUndefined();
        });
    });

    describe('selectChallengeInfo', () => {
        it('should return challenge type, reason, and delivery', () => {
            const challenge = createMockChallenge({
                challengeType: 'mfa',
                challengeReason: 'setup',
                challengeDelivery: 'totp',
            });
            const result = AuthSelectors.selectChallengeInfo(withAuthState({ challenge }));
            expect(result.type).toBe('mfa');
            expect(result.reason).toBe('setup');
            expect(result.delivery).toBe('totp');
        });
    });

    describe('selectHasChallenge', () => {
        it('should return true when challenge token exists', () => {
            const result = AuthSelectors.selectHasChallenge(
                withAuthState({ challenge: createMockChallenge({ authChallengeToken: 'ct' }) }),
            );
            expect(result).toBe(true);
        });

        it('should return false when no challenge token', () => {
            const result = AuthSelectors.selectHasChallenge(
                withAuthState({ challenge: createMockChallenge({ authChallengeToken: null }) }),
            );
            expect(result).toBe(false);
        });
    });

    describe('selectTotpData', () => {
        it('should return otpAuthUri and secretKey', () => {
            const challenge = createMockChallenge({
                otpAuthUri: 'otpauth://totp/Test',
                secretKey: 'ABCDEF',
            });
            const result = AuthSelectors.selectTotpData(withAuthState({ challenge }));
            expect(result.otpAuthUri).toBe('otpauth://totp/Test');
            expect(result.secretKey).toBe('ABCDEF');
        });
    });

    describe('selectUserRole', () => {
        it('should return user role', () => {
            const user = createMockUser({ role: 'System Administrator' });
            const result = AuthSelectors.selectUserRole(withAuthState({ user }));
            expect(result).toBe('System Administrator');
        });

        it('should return undefined when no user', () => {
            const result = AuthSelectors.selectUserRole(withAuthState({ user: null }));
            expect(result).toBeUndefined();
        });
    });

    describe('selectIsAdmin', () => {
        it('should return true for SYSTEM_ADMIN role', () => {
            const user = createMockUser({ role: 'System Administrator' });
            const result = AuthSelectors.selectIsAdmin(withAuthState({ user }));
            expect(result).toBe(true);
        });

        it('should return false for non-admin roles', () => {
            const user = createMockUser({ role: 'Quality Control Officer' });
            const result = AuthSelectors.selectIsAdmin(withAuthState({ user }));
            expect(result).toBe(false);
        });

        it('should return false when no user', () => {
            const result = AuthSelectors.selectIsAdmin(withAuthState({ user: null }));
            expect(result).toBe(false);
        });
    });

    describe('selectAuthInitialized', () => {
        it('should return true when initialized', () => {
            const result = AuthSelectors.selectAuthInitialized(withAuthState({ initialized: true }));
            expect(result).toBe(true);
        });

        it('should return false when not initialized', () => {
            const result = AuthSelectors.selectAuthInitialized(withAuthState({ initialized: false }));
            expect(result).toBe(false);
        });
    });
});

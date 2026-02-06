import { authReducer } from './auth.reducer';
import * as AuthActions from './auth.actions';
import { initialAuthState } from './auth.state';
import { AuthState } from '@/app/shared/interfaces';
import { createMockUser, createMockAuthState } from './testing/auth-test-helpers';

describe('Auth Reducer', () => {
    describe('initial state', () => {
        it('should return the initial state on unknown action', () => {
            const action = { type: 'UNKNOWN' } as any;
            const state = authReducer(undefined, action);
            expect(state).toEqual(initialAuthState);
        });
    });

    describe('login actions', () => {
        it('should set isLoading to true and clear error on login', () => {
            const state = createMockAuthState({ error: 'previous error' });
            const action = AuthActions.login({ credentials: { email: 'test@test.com', password: 'pass' } });
            const result = authReducer(state, action);
            expect(result.isLoading).toBe(true);
            expect(result.error).toBeNull();
        });

        it('should set tokens and isLoggedIn on loginSuccess with tokens', () => {
            const action = AuthActions.loginSuccess({
                accessToken: 'at',
                refreshToken: 'rt',
            });
            const result = authReducer(initialAuthState, action);
            expect(result.tokens).toEqual({ accessToken: 'at', refreshToken: 'rt' });
            expect(result.isLoggedIn).toBe(true);
            expect(result.isLoading).toBe(false);
        });

        it('should set tokens to null when no tokens on loginSuccess', () => {
            const action = AuthActions.loginSuccess({
                authChallengeToken: 'ct',
                challenge: { type: 'mfa', reason: 'setup' } as any,
            });
            const result = authReducer(initialAuthState, action);
            expect(result.tokens).toBeNull();
            expect(result.isLoggedIn).toBe(false);
        });

        it('should set challenge state on loginSuccess', () => {
            const action = AuthActions.loginSuccess({
                authChallengeToken: 'ct',
                challenge: { type: 'mfa', reason: 'setup', delivery: 'totp', details: { phoneNumber: '1234' } } as any,
            });
            const result = authReducer(initialAuthState, action);
            expect(result.challenge!.authChallengeToken).toBe('ct');
            expect(result.challenge!.challengeType).toBe('mfa');
            expect(result.challenge!.challengeReason).toBe('setup');
            expect(result.challenge!.challengeDelivery).toBe('totp');
        });

        it('should set error on loginFailure', () => {
            const action = AuthActions.loginFailure({ error: 'Invalid credentials' });
            const result = authReducer(initialAuthState, action);
            expect(result.error).toBe('Invalid credentials');
            expect(result.isLoading).toBe(false);
        });
    });

    describe('MFA setup actions', () => {
        it('should set isLoading on initiateMfaSetup', () => {
            const action = AuthActions.initiateMfaSetup({ mfaType: 'totp' });
            const result = authReducer(initialAuthState, action);
            expect(result.isLoading).toBe(true);
            expect(result.error).toBeNull();
        });

        it('should store TOTP data on initiateMfaSetupSuccess', () => {
            const action = AuthActions.initiateMfaSetupSuccess({
                authChallengeToken: 'ct',
                challenge: { type: 'mfa', reason: 'setup' } as any,
                otpAuthUri: 'otpauth://totp/...',
                secretKey: 'ABCDEF',
            });
            const result = authReducer(initialAuthState, action);
            expect(result.challenge!.otpAuthUri).toBe('otpauth://totp/...');
            expect(result.challenge!.secretKey).toBe('ABCDEF');
            expect(result.isLoading).toBe(false);
        });

        it('should set error on initiateMfaSetupFailure', () => {
            const action = AuthActions.initiateMfaSetupFailure({ error: 'MFA setup failed' });
            const result = authReducer(initialAuthState, action);
            expect(result.error).toBe('MFA setup failed');
            expect(result.isLoading).toBe(false);
        });
    });

    describe('verify MFA code actions', () => {
        it('should set isLoading on verifyMfaCode', () => {
            const action = AuthActions.verifyMfaCode({ code: '123456' });
            const result = authReducer(initialAuthState, action);
            expect(result.isLoading).toBe(true);
        });

        it('should update challenge on verifyMfaCodeSuccess', () => {
            const action = AuthActions.verifyMfaCodeSuccess({
                authChallengeToken: 'new-ct',
                challenge: { type: 'device', reason: 'new_device' } as any,
            });
            const result = authReducer(initialAuthState, action);
            expect(result.challenge!.authChallengeToken).toBe('new-ct');
            expect(result.challenge!.challengeType).toBe('device');
            expect(result.isLoading).toBe(false);
        });

        it('should set error on verifyMfaCodeFailure', () => {
            const action = AuthActions.verifyMfaCodeFailure({ error: 'Invalid code' });
            const result = authReducer(initialAuthState, action);
            expect(result.error).toBe('Invalid code');
        });
    });

    describe('verify device actions', () => {
        it('should set isLoading on verifyDevice', () => {
            const action = AuthActions.verifyDevice({ code: '123456' });
            const result = authReducer(initialAuthState, action);
            expect(result.isLoading).toBe(true);
        });

        it('should update challenge on verifyDeviceSuccess', () => {
            const action = AuthActions.verifyDeviceSuccess({
                authChallengeToken: 'ct',
            });
            const result = authReducer(initialAuthState, action);
            expect(result.challenge!.authChallengeToken).toBe('ct');
            expect(result.isLoading).toBe(false);
        });

        it('should set error on verifyDeviceFailure', () => {
            const action = AuthActions.verifyDeviceFailure({ error: 'Device error' });
            const result = authReducer(initialAuthState, action);
            expect(result.error).toBe('Device error');
        });
    });

    describe('complete login actions', () => {
        it('should set isLoading on completeLogin', () => {
            const action = AuthActions.completeLogin();
            const result = authReducer(initialAuthState, action);
            expect(result.isLoading).toBe(true);
        });

        it('should set tokens on completeLoginSuccess', () => {
            const action = AuthActions.completeLoginSuccess({
                accessToken: 'at',
                refreshToken: 'rt',
            });
            const result = authReducer(initialAuthState, action);
            expect(result.tokens).toEqual({ accessToken: 'at', refreshToken: 'rt' });
            expect(result.isLoggedIn).toBe(true);
            expect(result.isLoading).toBe(false);
        });

        it('should set error on completeLoginFailure', () => {
            const action = AuthActions.completeLoginFailure({ error: 'Complete failed' });
            const result = authReducer(initialAuthState, action);
            expect(result.error).toBe('Complete failed');
        });
    });

    describe('load user profile actions', () => {
        it('should clear error on loadUserProfile', () => {
            const state = createMockAuthState({ error: 'old error' });
            const action = AuthActions.loadUserProfile();
            const result = authReducer(state, action);
            expect(result.error).toBeNull();
        });

        it('should set user and initialized on loadUserProfileSuccess', () => {
            const user = createMockUser();
            const action = AuthActions.loadUserProfileSuccess({ user });
            const result = authReducer(initialAuthState, action);
            expect(result.user).toEqual(user);
            expect(result.isLoggedIn).toBe(true);
            expect(result.initialized).toBe(true);
        });

        it('should set error and initialized on loadUserProfileFailure', () => {
            const action = AuthActions.loadUserProfileFailure({ error: 'Profile load failed' });
            const result = authReducer(initialAuthState, action);
            expect(result.error).toBe('Profile load failed');
            expect(result.initialized).toBe(true);
        });
    });

    describe('refresh token actions', () => {
        it('should clear error on refreshToken', () => {
            const state = createMockAuthState({ error: 'old' });
            const action = AuthActions.refreshToken();
            const result = authReducer(state, action);
            expect(result.error).toBeNull();
        });

        it('should update tokens on refreshTokenSuccess', () => {
            const action = AuthActions.refreshTokenSuccess({
                accessToken: 'new-at',
                refreshToken: 'new-rt',
            });
            const result = authReducer(initialAuthState, action);
            expect(result.tokens).toEqual({ accessToken: 'new-at', refreshToken: 'new-rt' });
            expect(result.isLoggedIn).toBe(true);
        });

        it('should set tokens to null when no tokens on refreshTokenSuccess', () => {
            const action = AuthActions.refreshTokenSuccess({});
            const result = authReducer(initialAuthState, action);
            expect(result.tokens).toBeNull();
        });

        it('should set error on refreshTokenFailure', () => {
            const action = AuthActions.refreshTokenFailure({ error: 'Refresh failed' });
            const result = authReducer(initialAuthState, action);
            expect(result.error).toBe('Refresh failed');
        });
    });

    describe('logout actions', () => {
        it('should set isLoading on logout', () => {
            const action = AuthActions.logout();
            const result = authReducer(initialAuthState, action);
            expect(result.isLoading).toBe(true);
        });

        it('should reset to initial state with initialized true on logoutSuccess', () => {
            const loggedInState = createMockAuthState({
                user: createMockUser(),
                isLoggedIn: true,
                tokens: { accessToken: 'at', refreshToken: 'rt' },
            });
            const action = AuthActions.logoutSuccess();
            const result = authReducer(loggedInState, action);
            expect(result.user).toBeNull();
            expect(result.isLoggedIn).toBe(false);
            expect(result.tokens).toEqual({ accessToken: null, refreshToken: null });
            expect(result.initialized).toBe(true);
        });

        it('should set error on logoutFailure', () => {
            const action = AuthActions.logoutFailure({ error: 'Logout failed' });
            const result = authReducer(initialAuthState, action);
            expect(result.error).toBe('Logout failed');
        });
    });

    describe('challenge actions', () => {
        it('should clear challenge on clearChallenge', () => {
            const state = createMockAuthState({
                challenge: { authChallengeToken: 'ct', challengeType: 'mfa', challengeReason: 'r', challengeDelivery: 'd' },
            });
            const action = AuthActions.clearChallenge();
            const result = authReducer(state, action);
            expect(result.challenge!.authChallengeToken).toBeNull();
            expect(result.challenge!.challengeType).toBeNull();
        });

        it('should restore challenge state on restoreChallengeState', () => {
            const action = AuthActions.restoreChallengeState({
                authChallengeToken: 'restored-ct',
                challenge: { type: 'mfa', reason: 'setup', delivery: 'sms' } as any,
            });
            const result = authReducer(initialAuthState, action);
            expect(result.challenge!.authChallengeToken).toBe('restored-ct');
            expect(result.challenge!.challengeType).toBe('mfa');
        });

        it('should update only authChallengeToken on updateAuthChallengeToken', () => {
            const state = createMockAuthState({
                challenge: { authChallengeToken: 'old', challengeType: 'mfa', challengeReason: 'r', challengeDelivery: 'd' },
            });
            const action = AuthActions.updateAuthChallengeToken({ authChallengeToken: 'new-token' });
            const result = authReducer(state, action);
            expect(result.challenge!.authChallengeToken).toBe('new-token');
            expect(result.challenge!.challengeType).toBe('mfa');
        });

        it('should update challenge on initiateChallengeVerification', () => {
            const action = AuthActions.initiateChallengeVerification({
                authChallengeToken: 'ct',
                challenge: { type: 'device', reason: 'new_device' } as any,
            });
            const result = authReducer(initialAuthState, action);
            expect(result.challenge!.challengeType).toBe('device');
            expect(result.isLoading).toBe(false);
        });
    });

    describe('misc actions', () => {
        it('should set initialized on appLoaded', () => {
            const action = AuthActions.appLoaded();
            const result = authReducer(initialAuthState, action);
            expect(result.initialized).toBe(true);
        });

        it('should clear error on clearError', () => {
            const state = createMockAuthState({ error: 'some error' });
            const action = AuthActions.clearError();
            const result = authReducer(state, action);
            expect(result.error).toBe('');
        });

        it('should set isLoading on changeMfaMethod', () => {
            const action = AuthActions.changeMfaMethod({ mfaMethodId: 'sms' });
            const result = authReducer(initialAuthState, action);
            expect(result.isLoading).toBe(true);
        });

        it('should update challenge on changeMfaMethodSuccess', () => {
            const action = AuthActions.changeMfaMethodSuccess({
                authChallengeToken: 'ct',
                challenge: { type: 'mfa', delivery: 'sms' } as any,
            });
            const result = authReducer(initialAuthState, action);
            expect(result.challenge!.challengeDelivery).toBe('sms');
            expect(result.isLoading).toBe(false);
        });

        it('should set error on changeMfaMethodFailure', () => {
            const action = AuthActions.changeMfaMethodFailure({ error: 'Change failed' });
            const result = authReducer(initialAuthState, action);
            expect(result.error).toBe('Change failed');
        });

        it('should set isLoading on changePassword', () => {
            const action = AuthActions.changePassword({ newPassword: 'new', confirmPassword: 'new' });
            const result = authReducer(initialAuthState, action);
            expect(result.isLoading).toBe(true);
        });

        it('should update challenge on changePasswordSuccess', () => {
            const action = AuthActions.changePasswordSuccess({
                authChallengeToken: 'ct',
                challenge: { type: 'complete' } as any,
            });
            const result = authReducer(initialAuthState, action);
            expect(result.challenge!.authChallengeToken).toBe('ct');
            expect(result.isLoading).toBe(false);
        });

        it('should set error on changePasswordFailure', () => {
            const action = AuthActions.changePasswordFailure({ error: 'Password change failed' });
            const result = authReducer(initialAuthState, action);
            expect(result.error).toBe('Password change failed');
        });

        it('should not modify state on skipPasswordChange', () => {
            const state = createMockAuthState({ isLoading: false });
            const action = AuthActions.skipPasswordChange();
            const result = authReducer(state, action);
            expect(result).toEqual(state);
        });
    });

    describe('state immutability', () => {
        it('should not mutate the previous state', () => {
            const state = createMockAuthState();
            const frozenState = Object.freeze(state);
            const action = AuthActions.login({ credentials: { email: 'a@b.com', password: 'p' } });
            const result = authReducer(frozenState as AuthState, action);
            expect(result).not.toBe(frozenState);
        });
    });
});

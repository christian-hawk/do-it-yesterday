import { AuthState, ChallengeState, User, AuthTokens } from '@/app/shared/interfaces';
import { initialAuthState } from '../auth.state';

export function createMockUser(overrides: Partial<User> = {}): User {
    return {
        id: 'user-123',
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
        role: 'Quality Control Officer',
        status: 'active',
        ...overrides,
    };
}

export function createMockTokens(overrides: Partial<AuthTokens> = {}): AuthTokens {
    return {
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        ...overrides,
    };
}

export function createMockChallenge(overrides: Partial<ChallengeState> = {}): ChallengeState {
    return {
        authChallengeToken: 'mock-challenge-token',
        challengeType: 'mfa',
        challengeReason: 'MFA required',
        challengeDelivery: 'totp',
        ...overrides,
    };
}

export function createMockAuthState(overrides: Partial<AuthState> = {}): AuthState {
    return {
        ...initialAuthState,
        ...overrides,
    };
}

/**
 * Creates a valid-looking JWT token for testing.
 * The payload will be base64-encoded but the signature is fake.
 */
export function createMockJwt(payload: Record<string, unknown> = {}): string {
    const defaultPayload = {
        sub: 'user-123',
        exp: Math.floor(Date.now() / 1000) + 3600,
        iat: Math.floor(Date.now() / 1000),
        ...payload,
    };
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = btoa(JSON.stringify(defaultPayload));
    return `${header}.${body}.fake-signature`;
}

/**
 * Creates an expired JWT token for testing.
 */
export function createExpiredJwt(): string {
    return createMockJwt({ exp: Math.floor(Date.now() / 1000) - 3600 });
}

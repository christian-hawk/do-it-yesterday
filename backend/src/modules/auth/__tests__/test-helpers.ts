import { Request } from 'express';
import { UserRole, UserStatus } from '@qc/shared/enums';
import { JwtPayload, AuthChallengeTokenPayload, AuthTokens } from '../interfaces';

export function createMockRequest(overrides: Partial<Request> = {}): Request {
    return {
        headers: {
            'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
            authorization: 'Bearer mock-token',
            ...((overrides.headers as Record<string, string>) || {}),
        },
        ip: '127.0.0.1',
        get: jest.fn((header: string) => {
            const headers = {
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
                authorization: 'Bearer mock-token',
                ...((overrides.headers as Record<string, string>) || {}),
            };
            return headers[header.toLowerCase()];
        }),
        ...overrides,
    } as unknown as Request;
}

export function createMockUser(overrides: Record<string, any> = {}) {
    return {
        id: 'user-123',
        email: 'test@example.com',
        role: UserRole.QC_OFFICER,
        status: UserStatus.ACTIVE,
        password: '$argon2id$v=19$m=65536,t=3,p=4$hash',
        hashedRefreshToken: '$2b$10$hashedRefreshToken',
        passwordChangedAt: null,
        passwordResetToken: null,
        failedLoginAttempts: 0,
        comparePassword: jest.fn().mockResolvedValue(true),
        ...overrides,
    };
}

export function createMockJwtPayload(overrides: Partial<JwtPayload> = {}): JwtPayload {
    return {
        sub: 'user-123',
        email: 'test@example.com',
        role: UserRole.QC_OFFICER,
        rememberMe: false,
        iat: Math.floor(Date.now() / 1000),
        ...overrides,
    };
}

export function createMockChallengeTokenPayload(
    overrides: Partial<AuthChallengeTokenPayload> = {},
): AuthChallengeTokenPayload {
    return {
        sub: 'user-123',
        mfaConfigured: true,
        mfaRequired: true,
        mfaVerified: false,
        deviceVerified: false,
        passwordChangeRequired: false,
        rememberMe: false,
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

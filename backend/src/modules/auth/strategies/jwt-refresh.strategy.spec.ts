import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserService } from '@qc/modules/users';
import { JwtRefreshStrategy } from './jwt-refresh.strategy';
import { createMockUser, createMockJwtPayload, createMockRequest } from '../__tests__/test-helpers';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt');

describe('JwtRefreshStrategy', () => {
    let strategy: JwtRefreshStrategy;
    let mockFindForTokenRefresh: jest.Mock;

    beforeEach(() => {
        mockFindForTokenRefresh = jest.fn();

        const configService = {
            getOrThrow: jest.fn().mockReturnValue('test-secret-key'),
            get: jest.fn(),
        };

        const userService = {
            findForTokenRefresh: mockFindForTokenRefresh,
        };

        strategy = new JwtRefreshStrategy(
            configService as any,
            userService as any,
        );
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(strategy).toBeDefined();
    });

    describe('validate', () => {
        it('should return user data when refresh token is valid', async () => {
            const user = createMockUser();
            mockFindForTokenRefresh.mockResolvedValue(user);
            (bcrypt.compare as jest.Mock).mockResolvedValue(true);
            const req = createMockRequest({
                headers: { authorization: 'Bearer valid-refresh-token' } as any,
            });

            const result = await strategy.validate(req, createMockJwtPayload());

            expect(result).toEqual({
                sub: 'user-123',
                email: 'test@example.com',
                role: user.role,
                refreshToken: 'valid-refresh-token',
            });
        });

        it('should throw ForbiddenException when no refresh token in header', async () => {
            const req = createMockRequest({
                headers: {} as any,
            });
            // Override get to return undefined
            (req as any).get = jest.fn().mockReturnValue(undefined);

            try {
                await strategy.validate(req, createMockJwtPayload());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Refresh token malformed');
            }
        });

        it('should throw ForbiddenException when user not found', async () => {
            mockFindForTokenRefresh.mockResolvedValue(null);
            const req = createMockRequest();

            try {
                await strategy.validate(req, createMockJwtPayload());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Access Denied');
            }
        });

        it('should throw ForbiddenException when user has no stored refresh token', async () => {
            mockFindForTokenRefresh.mockResolvedValue(
                createMockUser({ hashedRefreshToken: null }),
            );
            const req = createMockRequest();

            try {
                await strategy.validate(req, createMockJwtPayload());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Access Denied');
            }
        });

        it('should throw ForbiddenException when tokens do not match', async () => {
            mockFindForTokenRefresh.mockResolvedValue(createMockUser());
            (bcrypt.compare as jest.Mock).mockResolvedValue(false);
            const req = createMockRequest();

            try {
                await strategy.validate(req, createMockJwtPayload());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Token mismatch');
            }
        });

        it('should compare refresh token with stored hash', async () => {
            const user = createMockUser({ hashedRefreshToken: '$2b$10$storedHash' });
            mockFindForTokenRefresh.mockResolvedValue(user);
            (bcrypt.compare as jest.Mock).mockResolvedValue(true);
            const req = createMockRequest();

            await strategy.validate(req, createMockJwtPayload());

            expect(bcrypt.compare).toHaveBeenCalledTimes(1);
            const compareArgs = (bcrypt.compare as jest.Mock).mock.calls[0];
            expect(typeof compareArgs[0]).toBe('string');
            expect(compareArgs[1]).toBe('$2b$10$storedHash');
        });

        it('should extract token by removing Bearer prefix', async () => {
            const user = createMockUser();
            mockFindForTokenRefresh.mockResolvedValue(user);
            (bcrypt.compare as jest.Mock).mockResolvedValue(true);
            const req = createMockRequest({
                headers: { authorization: 'Bearer my-special-token' } as any,
            });

            const result = await strategy.validate(req, createMockJwtPayload());

            expect(result.refreshToken).toBe('my-special-token');
        });
    });
});

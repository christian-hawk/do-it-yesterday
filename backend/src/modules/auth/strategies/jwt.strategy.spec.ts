import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserService } from '@qc/modules/users';
import { UserRole, UserStatus } from '@qc/shared/enums';
import { JwtStrategy } from './jwt.strategy';
import { createMockUser, createMockJwtPayload } from '../__tests__/test-helpers';

describe('JwtStrategy', () => {
    let strategy: JwtStrategy;
    let mockFindForJwtValidation: jest.Mock;

    beforeEach(() => {
        mockFindForJwtValidation = jest.fn();

        const configService = {
            getOrThrow: jest.fn().mockReturnValue('test-secret-key'),
            get: jest.fn(),
        };

        const userService = {
            findForJwtValidation: mockFindForJwtValidation,
        };

        strategy = new JwtStrategy(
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
        it('should return user for valid payload', async () => {
            const user = createMockUser();
            mockFindForJwtValidation.mockResolvedValue(user);

            const result = await strategy.validate(createMockJwtPayload());

            expect(result).toEqual(user);
        });

        it('should throw UnauthorizedException when user not found', async () => {
            mockFindForJwtValidation.mockResolvedValue(null);

            try {
                await strategy.validate(createMockJwtPayload());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('User not found');
            }
        });

        it('should throw UnauthorizedException for pending account', async () => {
            mockFindForJwtValidation.mockResolvedValue(
                createMockUser({ status: UserStatus.PENDING }),
            );

            try {
                await strategy.validate(createMockJwtPayload());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('not activated');
            }
        });

        it('should throw UnauthorizedException for blocked account', async () => {
            mockFindForJwtValidation.mockResolvedValue(
                createMockUser({ status: UserStatus.BLOCKED }),
            );

            try {
                await strategy.validate(createMockJwtPayload());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('blocked');
            }
        });

        it('should throw when password changed after token issued', async () => {
            const user = createMockUser({
                passwordChangedAt: new Date(Date.now() + 10000), // Changed after token
            });
            mockFindForJwtValidation.mockResolvedValue(user);
            const payload = createMockJwtPayload({
                iat: Math.floor(Date.now() / 1000) - 60, // Issued 1 minute ago
            });

            try {
                await strategy.validate(payload);
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Password has been changed');
            }
        });

        it('should not throw when password changed before token issued', async () => {
            const user = createMockUser({
                passwordChangedAt: new Date(Date.now() - 120000), // Changed 2 minutes ago
            });
            mockFindForJwtValidation.mockResolvedValue(user);
            const payload = createMockJwtPayload({
                iat: Math.floor(Date.now() / 1000) - 60, // Issued 1 minute ago
            });

            const result = await strategy.validate(payload);

            expect(result).toEqual(user);
        });

        it('should not check passwordChangedAt when no iat in payload', async () => {
            const user = createMockUser({
                passwordChangedAt: new Date(),
            });
            mockFindForJwtValidation.mockResolvedValue(user);
            const payload = createMockJwtPayload({ iat: undefined });

            const result = await strategy.validate(payload);

            expect(result).toEqual(user);
        });

        it('should not check passwordChangedAt when it is null', async () => {
            const user = createMockUser({ passwordChangedAt: null });
            mockFindForJwtValidation.mockResolvedValue(user);

            const result = await strategy.validate(createMockJwtPayload());

            expect(result).toEqual(user);
        });

        it('should call findForJwtValidation with user sub', async () => {
            mockFindForJwtValidation.mockResolvedValue(createMockUser());
            const payload = createMockJwtPayload({ sub: 'specific-user-id' });

            await strategy.validate(payload);

            expect(mockFindForJwtValidation).toHaveBeenCalledWith('specific-user-id');
        });
    });
});

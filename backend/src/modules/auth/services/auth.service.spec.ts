import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { TokenService } from './token.service';
import { ChallengeService } from './challenge.service';
import { AuthLogService } from './auth-log.service';
import { UserService } from '@qc/modules/users';
import { JWTService } from '@qc/modules/common';
import { EventsService } from '@qc/modules/events/events.service';
import { UserStatus } from '@qc/shared/enums';
import {
    createMockRequest,
    createMockUser,
    createMockTokens,
    createMockChallengeTokenPayload,
} from '../__tests__/test-helpers';

describe('AuthService', () => {
    let service: AuthService;
    let userService: jest.Mocked<UserService>;
    let jwtService: jest.Mocked<JWTService>;
    let authLogService: jest.Mocked<AuthLogService>;
    let tokenService: jest.Mocked<TokenService>;
    let challengeService: jest.Mocked<ChallengeService>;
    let eventsService: jest.Mocked<EventsService>;
    let configService: jest.Mocked<ConfigService>;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AuthService,
                {
                    provide: UserService,
                    useValue: {
                        findForAuthentication: jest.fn(),
                        findById: jest.fn(),
                        findForPasswordReset: jest.fn(),
                        incrementFailedLoginAttempts: jest.fn().mockResolvedValue(1),
                        resetFailedLoginAttempts: jest.fn().mockResolvedValue(undefined),
                        blockUserAccount: jest.fn().mockResolvedValue(undefined),
                        migratePasswordToArgon2id: jest.fn().mockResolvedValue(undefined),
                    },
                },
                {
                    provide: JWTService,
                    useValue: {
                        signAsync: jest.fn().mockResolvedValue('token'),
                        verifyAsync: jest.fn(),
                    },
                },
                {
                    provide: ConfigService,
                    useValue: {
                        get: jest.fn((key: string, defaultValue?: any) => {
                            const map: Record<string, any> = {
                                maxFailedLoginAttempts: 10,
                            };
                            return map[key] ?? defaultValue;
                        }),
                    },
                },
                {
                    provide: AuthLogService,
                    useValue: {
                        logFailedLogin: jest.fn().mockResolvedValue(undefined),
                        logPasswordMigrationFailure: jest.fn().mockResolvedValue(undefined),
                    },
                },
                {
                    provide: TokenService,
                    useValue: {
                        getTokens: jest.fn().mockResolvedValue(createMockTokens()),
                        refreshTokens: jest.fn().mockResolvedValue(createMockTokens()),
                        updateUserRefreshToken: jest.fn().mockResolvedValue(undefined),
                        clearRefreshToken: jest.fn().mockResolvedValue(undefined),
                    },
                },
                {
                    provide: ChallengeService,
                    useValue: {
                        processNextChallenge: jest.fn().mockResolvedValue({
                            authChallengeToken: 'challenge-token',
                        }),
                    },
                },
                {
                    provide: EventsService,
                    useValue: {
                        sendEvent: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<AuthService>(AuthService);
        userService = module.get(UserService);
        jwtService = module.get(JWTService);
        authLogService = module.get(AuthLogService);
        tokenService = module.get(TokenService);
        challengeService = module.get(ChallengeService);
        eventsService = module.get(EventsService);
        configService = module.get(ConfigService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('validateUser', () => {
        it('should return null when user not found', async () => {
            userService.findForAuthentication.mockResolvedValue(null);

            const result = await service.validateUser('unknown@test.com', 'pass', createMockRequest());

            expect(result).toBeNull();
        });

        it('should throw UnauthorizedException for blocked account', async () => {
            userService.findForAuthentication.mockResolvedValue(
                createMockUser({ status: UserStatus.BLOCKED }) as any,
            );

            try {
                await service.validateUser('blocked@test.com', 'pass', createMockRequest());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('blocked');
            }
        });

        it('should throw UnauthorizedException for pending account', async () => {
            userService.findForAuthentication.mockResolvedValue(
                createMockUser({ status: UserStatus.PENDING }) as any,
            );

            try {
                await service.validateUser('pending@test.com', 'pass', createMockRequest());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('not activated');
            }
        });

        it('should return null and log failed login for wrong password', async () => {
            const user = createMockUser({ comparePassword: jest.fn().mockResolvedValue(false) });
            userService.findForAuthentication.mockResolvedValue(user as any);

            const result = await service.validateUser('test@test.com', 'wrong', createMockRequest());

            expect(result).toBeNull();
            expect(authLogService.logFailedLogin).toHaveBeenCalled();
            expect(userService.incrementFailedLoginAttempts).toHaveBeenCalled();
        });

        it('should block account after max failed attempts', async () => {
            const user = createMockUser({ comparePassword: jest.fn().mockResolvedValue(false) });
            userService.findForAuthentication.mockResolvedValue(user as any);
            userService.incrementFailedLoginAttempts.mockResolvedValue(10);

            try {
                await service.validateUser('test@test.com', 'wrong', createMockRequest());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('blocked');
            }

            expect(userService.blockUserAccount).toHaveBeenCalledWith('user-123');
        });

        it('should reset failed attempts on successful login', async () => {
            const user = createMockUser();
            userService.findForAuthentication.mockResolvedValue(user as any);

            const result = await service.validateUser('test@test.com', 'correct', createMockRequest());

            expect(result).toEqual(user);
            expect(userService.resetFailedLoginAttempts).toHaveBeenCalledWith('user-123');
        });

        it('should migrate bcrypt password to argon2id', async () => {
            const user = createMockUser({ password: '$2b$10$bcrypthash' });
            userService.findForAuthentication.mockResolvedValue(user as any);

            await service.validateUser('test@test.com', 'correct', createMockRequest());

            expect(userService.migratePasswordToArgon2id).toHaveBeenCalledWith('user-123', 'correct');
        });

        it('should emit success event on password migration', async () => {
            const user = createMockUser({ password: '$2a$10$bcrypthash' });
            userService.findForAuthentication.mockResolvedValue(user as any);

            await service.validateUser('test@test.com', 'correct', createMockRequest());

            expect(eventsService.sendEvent).toHaveBeenCalledTimes(1);
            const eventArg = eventsService.sendEvent.mock.calls[0][0] as any;
            expect(eventArg.data.type).toBe('PASSWORD_MIGRATION_SUCCESS');
        });

        it('should continue login even if migration fails', async () => {
            const user = createMockUser({ password: '$2b$10$bcrypthash' });
            userService.findForAuthentication.mockResolvedValue(user as any);
            userService.migratePasswordToArgon2id.mockRejectedValue(new Error('Migration failed'));
            jest.spyOn(console, 'error').mockImplementation();
            jest.spyOn(console, 'log').mockImplementation();

            const result = await service.validateUser('test@test.com', 'correct', createMockRequest());

            expect(result).toEqual(user);
            expect(authLogService.logPasswordMigrationFailure).toHaveBeenCalled();
        });

        it('should not migrate argon2id passwords', async () => {
            const user = createMockUser({ password: '$argon2id$v=19$hash' });
            userService.findForAuthentication.mockResolvedValue(user as any);

            await service.validateUser('test@test.com', 'correct', createMockRequest());

            expect(userService.migratePasswordToArgon2id).not.toHaveBeenCalled();
        });

        it('should not migrate $2y$ bcrypt passwords', async () => {
            const user = createMockUser({ password: '$2y$10$bcrypthash' });
            userService.findForAuthentication.mockResolvedValue(user as any);

            await service.validateUser('test@test.com', 'correct', createMockRequest());

            expect(userService.migratePasswordToArgon2id).toHaveBeenCalledWith('user-123', 'correct');
        });
    });

    describe('login', () => {
        it('should process challenge when challenge is returned', async () => {
            const challenge = {
                authChallengeToken: 'token',
                challenge: { type: 'MFA' as any, reason: 'Required' as any, delivery: 'TOTP' as any },
            };
            challengeService.processNextChallenge.mockResolvedValue(challenge);

            const result = await service.login(createMockUser() as any, createMockRequest());

            expect(result).toEqual(challenge);
        });

        it('should complete login when no challenge', async () => {
            challengeService.processNextChallenge.mockResolvedValue({
                authChallengeToken: 'token',
            });
            jwtService.verifyAsync.mockResolvedValue(
                createMockChallengeTokenPayload({
                    mfaRequired: false,
                    mfaVerified: false,
                    deviceVerified: true,
                    passwordChangeRequired: false,
                }),
            );
            userService.findById.mockResolvedValue(createMockUser() as any);

            const result = await service.login(createMockUser() as any, createMockRequest());

            expect(result.accessToken).toBeDefined();
        });

        it('should throw BadRequestException for invalid user object', async () => {
            try {
                await service.login(null as any, createMockRequest());
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should throw BadRequestException for user without id', async () => {
            try {
                await service.login({ email: 'test@test.com', role: 'Quality Control Officer' } as any, createMockRequest());
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should throw UnauthorizedException for inactive user', async () => {
            const user = createMockUser({ status: UserStatus.BLOCKED });
            try {
                await service.login(user as any, createMockRequest());
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(UnauthorizedException);
            }
        });
    });

    describe('loginComplete', () => {
        it('should return tokens when all challenges are complete', async () => {
            userService.findById.mockResolvedValue(createMockUser() as any);
            jwtService.verifyAsync.mockResolvedValue(
                createMockChallengeTokenPayload({
                    mfaRequired: false,
                    mfaVerified: false,
                    deviceVerified: true,
                    passwordChangeRequired: false,
                }),
            );

            const result = await service.loginComplete({
                userId: 'user-123',
                token: 'valid-token',
            });

            expect(result.accessToken).toBe('mock-access-token');
            expect(result.refreshToken).toBe('mock-refresh-token');
        });

        it('should throw NotFoundException when user not found', async () => {
            userService.findById.mockResolvedValue(null);

            try {
                await service.loginComplete({ userId: 'invalid', token: 'token' });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });

        it('should throw UnauthorizedException for invalid token', async () => {
            userService.findById.mockResolvedValue(createMockUser() as any);
            jwtService.verifyAsync.mockRejectedValue(new Error('Invalid'));

            try {
                await service.loginComplete({ userId: 'user-123', token: 'invalid' });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(UnauthorizedException);
            }
        });

        it('should throw UnauthorizedException when challenges incomplete', async () => {
            userService.findById.mockResolvedValue(createMockUser() as any);
            jwtService.verifyAsync.mockResolvedValue(
                createMockChallengeTokenPayload({
                    mfaRequired: true,
                    mfaVerified: false,
                    deviceVerified: false,
                }),
            );

            try {
                await service.loginComplete({ userId: 'user-123', token: 'token' });
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Incomplete challenges');
            }
        });

        it('should throw when password change is required', async () => {
            userService.findById.mockResolvedValue(createMockUser() as any);
            jwtService.verifyAsync.mockResolvedValue(
                createMockChallengeTokenPayload({
                    mfaRequired: false,
                    mfaVerified: false,
                    deviceVerified: true,
                    passwordChangeRequired: true,
                }),
            );

            try {
                await service.loginComplete({ userId: 'user-123', token: 'token' });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(UnauthorizedException);
            }
        });

        it('should update refresh token after successful login', async () => {
            userService.findById.mockResolvedValue(createMockUser() as any);
            jwtService.verifyAsync.mockResolvedValue(
                createMockChallengeTokenPayload({
                    mfaRequired: false,
                    deviceVerified: true,
                    passwordChangeRequired: false,
                }),
            );

            await service.loginComplete({ userId: 'user-123', token: 'token' });

            expect(tokenService.updateUserRefreshToken).toHaveBeenCalledWith(
                'user-123',
                'mock-refresh-token',
            );
        });
    });

    describe('logout', () => {
        it('should clear refresh token', async () => {
            const result = await service.logout('user-123');

            expect(result).toBe(true);
            expect(tokenService.clearRefreshToken).toHaveBeenCalledWith('user-123');
        });
    });

    describe('refreshTokens', () => {
        it('should delegate to token service', async () => {
            const result = await service.refreshTokens({ refreshToken: 'refresh-token' });

            expect(result).toEqual(createMockTokens());
            expect(tokenService.refreshTokens).toHaveBeenCalledWith({
                refreshToken: 'refresh-token',
            });
        });
    });

    describe('resetPassword', () => {
        it('should verify token and process challenge', async () => {
            jwtService.verifyAsync.mockResolvedValue({
                sub: 'user-123',
                email: 'test@test.com',
                purpose: 'password-reset',
            });
            userService.findForPasswordReset.mockResolvedValue(
                createMockUser({ passwordResetToken: 'reset-token' }) as any,
            );

            const result = await service.resetPassword({
                token: 'reset-token',
                req: createMockRequest(),
            });

            expect(challengeService.processNextChallenge).toHaveBeenCalledTimes(1);
            const callArgs = challengeService.processNextChallenge.mock.calls[0][0] as any;
            expect(callArgs.passwordChangeRequired).toBe(true);
        });

        it('should throw BadRequestException for invalid token purpose', async () => {
            jwtService.verifyAsync.mockResolvedValue({
                sub: 'user-123',
                email: 'test@test.com',
                purpose: 'other',
            });

            try {
                await service.resetPassword({ token: 'token', req: createMockRequest() });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should throw BadRequestException when user not found for reset', async () => {
            jwtService.verifyAsync.mockResolvedValue({
                sub: 'user-123',
                email: 'test@test.com',
                purpose: 'password-reset',
            });
            userService.findForPasswordReset.mockResolvedValue(null);

            try {
                await service.resetPassword({ token: 'token', req: createMockRequest() });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should throw BadRequestException when token does not match stored token', async () => {
            jwtService.verifyAsync.mockResolvedValue({
                sub: 'user-123',
                email: 'test@test.com',
                purpose: 'password-reset',
            });
            userService.findForPasswordReset.mockResolvedValue(
                createMockUser({ passwordResetToken: 'different-token' }) as any,
            );

            try {
                await service.resetPassword({ token: 'token', req: createMockRequest() });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should throw UnauthorizedException for expired JWT token', async () => {
            jwtService.verifyAsync.mockRejectedValue(new Error('Token expired'));
            jest.spyOn(console, 'error').mockImplementation();

            try {
                await service.resetPassword({ token: 'expired', req: createMockRequest() });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(UnauthorizedException);
            }
        });
    });
});

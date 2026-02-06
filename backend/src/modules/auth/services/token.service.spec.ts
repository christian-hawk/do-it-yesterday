import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ForbiddenException } from '@nestjs/common';
import { TokenService } from './token.service';
import { UserService } from '@qc/modules/users';
import { JWTService } from '@qc/modules/common';
import { UserStatus } from '@qc/shared/enums';
import * as bcrypt from 'bcrypt';
import { createMockUser, createMockJwtPayload } from '../__tests__/test-helpers';

jest.mock('bcrypt');

describe('TokenService', () => {
    let service: TokenService;
    let userService: jest.Mocked<UserService>;
    let jwtService: jest.Mocked<JWTService>;
    let configService: jest.Mocked<ConfigService>;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                TokenService,
                {
                    provide: UserService,
                    useValue: {
                        saveRefreshToken: jest.fn().mockResolvedValue(undefined),
                        findForTokenRefresh: jest.fn(),
                    },
                },
                {
                    provide: JWTService,
                    useValue: {
                        signAsync: jest.fn().mockResolvedValue('mock-token'),
                        verifyAsync: jest.fn(),
                    },
                },
                {
                    provide: ConfigService,
                    useValue: {
                        get: jest.fn((key: string, defaultValue?: any) => {
                            const map: Record<string, any> = {
                                saltRounds: 10,
                                jwtAccessExpiration: '5m',
                                jwtRefreshShortExpiration: '15m',
                                jwtRefreshLongExpiration: '7d',
                            };
                            return map[key] ?? defaultValue;
                        }),
                    },
                },
            ],
        }).compile();

        service = module.get<TokenService>(TokenService);
        userService = module.get(UserService);
        jwtService = module.get(JWTService);
        configService = module.get(ConfigService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('getTokens', () => {
        it('should generate access and refresh tokens', async () => {
            jwtService.signAsync
                .mockResolvedValueOnce('access-token')
                .mockResolvedValueOnce('refresh-token');

            const result = await service.getTokens({
                userId: 'user-123',
                email: 'test@example.com',
                role: createMockUser().role,
                rememberMe: false,
            });

            expect(result.accessToken).toBe('access-token');
            expect(result.refreshToken).toBe('refresh-token');
            expect(jwtService.signAsync).toHaveBeenCalledTimes(2);
        });

        it('should use short refresh expiration when rememberMe is false', async () => {
            jwtService.signAsync
                .mockResolvedValueOnce('access')
                .mockResolvedValueOnce('refresh');

            await service.getTokens({
                userId: 'user-123',
                email: 'test@example.com',
                role: createMockUser().role,
                rememberMe: false,
            });

            // Check the second call (refresh token) used the short expiration
            const secondCall = jwtService.signAsync.mock.calls[1];
            expect(typeof secondCall[0]).toBe('object');
            expect(secondCall[1]).toBe('15m');
        });

        it('should use long refresh expiration when rememberMe is true', async () => {
            jwtService.signAsync
                .mockResolvedValueOnce('access')
                .mockResolvedValueOnce('refresh');

            await service.getTokens({
                userId: 'user-123',
                email: 'test@example.com',
                role: createMockUser().role,
                rememberMe: true,
            });

            // Check the second call (refresh token) used the long expiration
            const secondCall = jwtService.signAsync.mock.calls[1];
            expect(typeof secondCall[0]).toBe('object');
            expect(secondCall[1]).toBe('7d');
        });

        it('should include correct payload in tokens', async () => {
            jwtService.signAsync.mockResolvedValue('token');

            await service.getTokens({
                userId: 'user-123',
                email: 'test@example.com',
                role: createMockUser().role,
                rememberMe: true,
            });

            // Both calls should receive the same payload; check the first call
            const firstCallPayload = jwtService.signAsync.mock.calls[0][0] as any;
            const firstCallExpiration = jwtService.signAsync.mock.calls[0][1];
            expect(typeof firstCallPayload).toBe('object');
            expect(firstCallPayload.sub).toBe('user-123');
            expect(firstCallPayload.email).toBe('test@example.com');
            expect(firstCallPayload.rememberMe).toBe(true);
            expect(typeof firstCallExpiration).toBe('string');
        });
    });

    describe('refreshTokens', () => {
        it('should generate new tokens when refresh token is valid', async () => {
            const mockUser = createMockUser();
            jwtService.verifyAsync.mockResolvedValue(createMockJwtPayload());
            userService.findForTokenRefresh.mockResolvedValue(mockUser as any);
            (bcrypt.compare as jest.Mock).mockResolvedValue(true);
            (bcrypt.hash as jest.Mock).mockResolvedValue('new-hashed-refresh');
            jwtService.signAsync
                .mockResolvedValueOnce('new-access')
                .mockResolvedValueOnce('new-refresh');

            const result = await service.refreshTokens({ refreshToken: 'valid-refresh-token' });

            expect(result.accessToken).toBe('new-access');
            expect(result.refreshToken).toBe('new-refresh');
        });

        it('should throw ForbiddenException when token verification fails', async () => {
            jwtService.verifyAsync.mockRejectedValue(new Error('Invalid'));

            try {
                await service.refreshTokens({ refreshToken: 'invalid' });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(ForbiddenException);
            }
        });

        it('should throw ForbiddenException when user not found', async () => {
            jwtService.verifyAsync.mockResolvedValue(createMockJwtPayload());
            userService.findForTokenRefresh.mockResolvedValue(null);

            try {
                await service.refreshTokens({ refreshToken: 'token' });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(ForbiddenException);
            }
        });

        it('should throw ForbiddenException when user has no hashed refresh token', async () => {
            jwtService.verifyAsync.mockResolvedValue(createMockJwtPayload());
            userService.findForTokenRefresh.mockResolvedValue(
                createMockUser({ hashedRefreshToken: null }) as any,
            );

            try {
                await service.refreshTokens({ refreshToken: 'token' });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(ForbiddenException);
            }
        });

        it('should throw ForbiddenException when user is not active', async () => {
            jwtService.verifyAsync.mockResolvedValue(createMockJwtPayload());
            userService.findForTokenRefresh.mockResolvedValue(
                createMockUser({ status: UserStatus.BLOCKED }) as any,
            );

            try {
                await service.refreshTokens({ refreshToken: 'token' });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(ForbiddenException);
            }
        });

        it('should throw ForbiddenException when token does not match stored hash', async () => {
            jwtService.verifyAsync.mockResolvedValue(createMockJwtPayload());
            userService.findForTokenRefresh.mockResolvedValue(createMockUser() as any);
            (bcrypt.compare as jest.Mock).mockResolvedValue(false);

            try {
                await service.refreshTokens({ refreshToken: 'mismatched' });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(ForbiddenException);
            }
        });

        it('should update refresh token hash after successful refresh', async () => {
            jwtService.verifyAsync.mockResolvedValue(createMockJwtPayload());
            userService.findForTokenRefresh.mockResolvedValue(createMockUser() as any);
            (bcrypt.compare as jest.Mock).mockResolvedValue(true);
            (bcrypt.hash as jest.Mock).mockResolvedValue('new-hashed');
            jwtService.signAsync
                .mockResolvedValueOnce('new-access')
                .mockResolvedValueOnce('new-refresh');

            await service.refreshTokens({ refreshToken: 'valid' });

            expect(userService.saveRefreshToken).toHaveBeenCalled();
        });
    });

    describe('updateUserRefreshToken', () => {
        it('should hash and save refresh token', async () => {
            (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-token');

            await service.updateUserRefreshToken('user-123', 'refresh-token');

            const hashArgs = (bcrypt.hash as jest.Mock).mock.calls[0];
            expect(hashArgs[0]).toBe('refresh-token');
            expect(hashArgs[1]).toBe(10);
            expect(userService.saveRefreshToken).toHaveBeenCalledWith('user-123', 'hashed-token');
        });
    });

    describe('clearRefreshToken', () => {
        it('should set refresh token to null', async () => {
            await service.clearRefreshToken('user-123');

            expect(userService.saveRefreshToken).toHaveBeenCalledWith('user-123', null);
        });
    });
});

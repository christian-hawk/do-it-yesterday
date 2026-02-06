import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { PasswordService } from './password.service';
import { PasswordHistoryService } from './password-history.service';
import { PasswordHashingService } from './password-hashing.service';
import { UserService } from '@qc/modules/users';
import { JWTService } from '@qc/modules/common';
import { LoopsService } from '@qc/modules/notifications';
import { UserStatus } from '@qc/shared/enums';
import { createMockUser } from '../__tests__/test-helpers';

describe('PasswordService', () => {
    let service: PasswordService;
    let userService: jest.Mocked<UserService>;
    let passwordHistoryService: jest.Mocked<PasswordHistoryService>;
    let passwordHashingService: jest.Mocked<PasswordHashingService>;
    let jwtService: jest.Mocked<JWTService>;
    let loopsService: jest.Mocked<LoopsService>;

    const MIN_PASSWORD_LENGTH = 8;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                PasswordService,
                {
                    provide: JWTService,
                    useValue: {
                        signAsync: jest.fn().mockResolvedValue('reset-token'),
                    },
                },
                {
                    provide: UserService,
                    useValue: {
                        findForEmailCheck: jest.fn(),
                        findForAuthentication: jest.fn(),
                        savePasswordResetToken: jest.fn().mockResolvedValue(undefined),
                        updateUser: jest.fn().mockResolvedValue({ id: 'user-123' }),
                    },
                },
                {
                    provide: PasswordHistoryService,
                    useValue: {
                        checkPasswordHistory: jest.fn().mockResolvedValue(true),
                        addToPasswordHistory: jest.fn().mockResolvedValue(undefined),
                    },
                },
                {
                    provide: PasswordHashingService,
                    useValue: {
                        hashPassword: jest.fn().mockResolvedValue('$argon2id$newhash'),
                    },
                },
                {
                    provide: ConfigService,
                    useValue: {
                        get: jest.fn((key: string, defaultValue?: any) => {
                            const map: Record<string, any> = {
                                minPasswordLength: MIN_PASSWORD_LENGTH,
                                verificationTokenExpiration: '1h',
                                frontendUrl: 'http://localhost:3000',
                                loopsPasswordResetTemplateId: 'template-123',
                            };
                            return map[key] ?? defaultValue;
                        }),
                    },
                },
                {
                    provide: LoopsService,
                    useValue: {
                        sendTransactionalEmail: jest.fn().mockResolvedValue(undefined),
                    },
                },
            ],
        }).compile();

        service = module.get<PasswordService>(PasswordService);
        userService = module.get(UserService);
        passwordHistoryService = module.get(PasswordHistoryService);
        passwordHashingService = module.get(PasswordHashingService);
        jwtService = module.get(JWTService);
        loopsService = module.get(LoopsService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('validatePasswordStrength (via setPassword)', () => {
        it('should reject password shorter than minimum length', async () => {
            try {
                await service.setPassword({ userId: 'user-123', newPassword: 'Ab1!', confirmPassword: 'Ab1!' });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should reject password without uppercase letter', async () => {
            try {
                await service.setPassword({ userId: 'user-123', newPassword: 'abcdefg1!', confirmPassword: 'abcdefg1!' });
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('uppercase');
            }
        });

        it('should reject password without digit', async () => {
            try {
                await service.setPassword({ userId: 'user-123', newPassword: 'Abcdefgh!', confirmPassword: 'Abcdefgh!' });
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('digit');
            }
        });

        it('should reject password without special character', async () => {
            try {
                await service.setPassword({ userId: 'user-123', newPassword: 'Abcdefg1h', confirmPassword: 'Abcdefg1h' });
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('special character');
            }
        });

        it('should accept valid password', async () => {
            await service.setPassword({
                userId: 'user-123',
                newPassword: 'StrongPass1!',
                confirmPassword: 'StrongPass1!',
            });

            expect(passwordHashingService.hashPassword).toHaveBeenCalledWith('StrongPass1!');
        });
    });

    describe('setPassword', () => {
        it('should reject mismatched passwords', async () => {
            try {
                await service.setPassword({
                    userId: 'user-123',
                    newPassword: 'StrongPass1!',
                    confirmPassword: 'DifferentPass1!',
                });
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('does not match');
            }
        });

        it('should check password history', async () => {
            await service.setPassword({
                userId: 'user-123',
                newPassword: 'StrongPass1!',
                confirmPassword: 'StrongPass1!',
            });

            expect(passwordHistoryService.checkPasswordHistory).toHaveBeenCalledWith('user-123', 'StrongPass1!');
        });

        it('should hash password with argon2id', async () => {
            await service.setPassword({
                userId: 'user-123',
                newPassword: 'StrongPass1!',
                confirmPassword: 'StrongPass1!',
            });

            expect(passwordHashingService.hashPassword).toHaveBeenCalledWith('StrongPass1!');
        });

        it('should update user with hashed password and invalidate sessions', async () => {
            await service.setPassword({
                userId: 'user-123',
                newPassword: 'StrongPass1!',
                confirmPassword: 'StrongPass1!',
            });

            expect(userService.updateUser).toHaveBeenCalledTimes(1);
            const updateArgs = userService.updateUser.mock.calls[0];
            expect(updateArgs[0]).toBe('user-123');
            expect(updateArgs[1].password).toBe('$argon2id$newhash');
            expect(updateArgs[1].passwordChangedAt).toBeInstanceOf(Date);
            expect(updateArgs[1].hashedRefreshToken).toBeNull();
        });

        it('should add to password history on success', async () => {
            await service.setPassword({
                userId: 'user-123',
                newPassword: 'StrongPass1!',
                confirmPassword: 'StrongPass1!',
            });

            expect(passwordHistoryService.addToPasswordHistory).toHaveBeenCalledWith('user-123', '$argon2id$newhash');
        });

        it('should not add to history if updateUser returns null', async () => {
            userService.updateUser.mockResolvedValue(null as any);

            await service.setPassword({
                userId: 'user-123',
                newPassword: 'StrongPass1!',
                confirmPassword: 'StrongPass1!',
            });

            expect(passwordHistoryService.addToPasswordHistory).not.toHaveBeenCalled();
        });
    });

    describe('changePassword', () => {
        it('should reject when new password is same as current', async () => {
            try {
                await service.changePassword({
                    userId: 'user-123',
                    currentPassword: 'SamePass1!',
                    newPassword: 'SamePass1!',
                    confirmPassword: 'SamePass1!',
                });
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('different from current');
            }
        });

        it('should reject when current password is incorrect', async () => {
            const user = createMockUser({ comparePassword: jest.fn().mockResolvedValue(false) });
            userService.findForAuthentication.mockResolvedValue(user as any);

            try {
                await service.changePassword({
                    userId: 'user-123',
                    currentPassword: 'WrongPass1!',
                    newPassword: 'NewPass123!',
                    confirmPassword: 'NewPass123!',
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(UnauthorizedException);
            }
        });

        it('should reject when user is not found', async () => {
            userService.findForAuthentication.mockResolvedValue(null);

            try {
                await service.changePassword({
                    userId: 'user-123',
                    currentPassword: 'OldPass1!',
                    newPassword: 'NewPass123!',
                    confirmPassword: 'NewPass123!',
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(UnauthorizedException);
            }
        });

        it('should set password when current password is verified', async () => {
            const user = createMockUser();
            userService.findForAuthentication.mockResolvedValue(user as any);

            await service.changePassword({
                userId: 'user-123',
                currentPassword: 'OldPass1!',
                newPassword: 'NewPass123!',
                confirmPassword: 'NewPass123!',
            });

            expect(passwordHashingService.hashPassword).toHaveBeenCalledWith('NewPass123!');
        });
    });

    describe('remindPassword', () => {
        it('should silently return when user not found', async () => {
            userService.findForEmailCheck.mockResolvedValue(null);

            await service.remindPassword({ email: 'nonexistent@example.com' });

            expect(jwtService.signAsync).not.toHaveBeenCalled();
        });

        it('should throw when user account is not active', async () => {
            userService.findForEmailCheck.mockResolvedValue(
                createMockUser({ status: UserStatus.BLOCKED }) as any,
            );

            try {
                await service.remindPassword({ email: 'blocked@example.com' });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should generate reset token and send email for active user', async () => {
            userService.findForEmailCheck.mockResolvedValue(createMockUser() as any);

            await service.remindPassword({ email: 'test@example.com' });

            expect(jwtService.signAsync).toHaveBeenCalledTimes(1);
            const signPayload = jwtService.signAsync.mock.calls[0][0] as any;
            expect(signPayload.sub).toBe('user-123');
            expect(signPayload.email).toBe('test@example.com');
            expect(signPayload.purpose).toBe('password-reset');
            expect(userService.savePasswordResetToken).toHaveBeenCalled();
            expect(loopsService.sendTransactionalEmail).toHaveBeenCalled();
        });

        it('should include reset link in email', async () => {
            userService.findForEmailCheck.mockResolvedValue(createMockUser() as any);

            await service.remindPassword({ email: 'test@example.com' });

            expect(loopsService.sendTransactionalEmail).toHaveBeenCalledTimes(1);
            const emailArgs = loopsService.sendTransactionalEmail.mock.calls[0];
            expect(emailArgs[0]).toBe('template-123');
            expect(emailArgs[1]).toBe('test@example.com');
            expect(emailArgs[2].verificationLink).toContain('reset-password/reset-token');
        });
    });

    describe('generateTemporaryPassword', () => {
        it('should generate password of default length', () => {
            const password = service.generateTemporaryPassword();
            expect(password.length).toBe(16);
        });

        it('should generate password of specified length', () => {
            const password = service.generateTemporaryPassword(24);
            expect(password.length).toBe(24);
        });

        it('should generate different passwords each time', () => {
            const password1 = service.generateTemporaryPassword();
            const password2 = service.generateTemporaryPassword();
            expect(password1).not.toBe(password2);
        });

        it('should only contain expected characters', () => {
            const password = service.generateTemporaryPassword(100);
            const validChars = /^[A-Za-z0-9!@#$%^&*]+$/;
            expect(password).toMatch(validChars);
        });
    });
});

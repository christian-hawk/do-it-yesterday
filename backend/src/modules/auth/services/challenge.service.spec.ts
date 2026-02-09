import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ChallengeService } from './challenge.service';
import { MfaService } from './mfa.service';
import { DeviceService } from './device.service';
import { PasswordService } from './password.service';
import { PasswordHistoryService } from './password-history.service';
import { AuthLogService } from './auth-log.service';
import { UserService } from '@qc/modules/users';
import { JWTService } from '@qc/modules/common';
import { ChallengeDelivery, ChallengeReason, ChallengeType, MfaStatus, MfaType } from '@qc/shared/enums';
import {
    createMockRequest,
    createMockUser,
    createMockChallengeTokenPayload,
} from '../__tests__/test-helpers';

describe('ChallengeService', () => {
    let service: ChallengeService;
    let mfaService: jest.Mocked<MfaService>;
    let deviceService: jest.Mocked<DeviceService>;
    let passwordService: jest.Mocked<PasswordService>;
    let passwordHistoryService: jest.Mocked<PasswordHistoryService>;
    let authLogService: jest.Mocked<AuthLogService>;
    let userService: jest.Mocked<UserService>;
    let jwtService: jest.Mocked<JWTService>;
    let configService: jest.Mocked<ConfigService>;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ChallengeService,
                {
                    provide: MfaService,
                    useValue: {
                        getUserDefaultMfaMethod: jest.fn(),
                        verifyMfaMethod: jest.fn().mockResolvedValue(true),
                        generateAndSendOtp: jest.fn().mockResolvedValue(undefined),
                        findById: jest.fn(),
                    },
                },
                {
                    provide: UserService,
                    useValue: {
                        findById: jest.fn().mockResolvedValue(createMockUser()),
                        savePasswordResetToken: jest.fn().mockResolvedValue(undefined),
                    },
                },
                {
                    provide: JWTService,
                    useValue: {
                        signAsync: jest.fn().mockResolvedValue('challenge-token'),
                        verifyAsync: jest.fn(),
                    },
                },
                {
                    provide: ConfigService,
                    useValue: {
                        get: jest.fn((key: string, defaultValue?: any) => {
                            const map: Record<string, any> = {
                                authSessionTokenExpiration: '10m',
                                mfaRequired: true,
                                deviceVerificationRequired: true,
                            };
                            return map[key] ?? defaultValue;
                        }),
                    },
                },
                {
                    provide: PasswordService,
                    useValue: {
                        setPassword: jest.fn().mockResolvedValue(undefined),
                    },
                },
                {
                    provide: PasswordHistoryService,
                    useValue: {
                        checkPasswordExpirationForUser: jest.fn().mockResolvedValue({
                            needsChange: false,
                            daysRemaining: 60,
                        }),
                    },
                },
                {
                    provide: DeviceService,
                    useValue: {
                        handleDeviceVerification: jest.fn(),
                        findExistingDevice: jest.fn(),
                        markDeviceTrusted: jest.fn().mockResolvedValue(undefined),
                    },
                },
                {
                    provide: AuthLogService,
                    useValue: {
                        logInvalidDeviceVerification: jest.fn().mockResolvedValue(undefined),
                    },
                },
            ],
        }).compile();

        service = module.get<ChallengeService>(ChallengeService);
        mfaService = module.get(MfaService);
        deviceService = module.get(DeviceService);
        passwordService = module.get(PasswordService);
        passwordHistoryService = module.get(PasswordHistoryService);
        authLogService = module.get(AuthLogService);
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

    describe('getChallengeType', () => {
        it('should map SMS to SMS delivery', () => {
            expect(service.getChallengeType(MfaType.SMS)).toBe(ChallengeDelivery.SMS);
        });

        it('should map TOTP to TOTP delivery', () => {
            expect(service.getChallengeType(MfaType.TOTP)).toBe(ChallengeDelivery.TOTP);
        });
    });

    describe('processNextChallenge', () => {
        it('should return MFA challenge when MFA is required and not verified', async () => {
            const defaultMfa = {
                id: 'mfa-123',
                type: MfaType.TOTP,
                isDefault: true,
                identifier: 'totp',
                status: MfaStatus.ACTIVE,
            };
            mfaService.getUserDefaultMfaMethod.mockResolvedValue(defaultMfa as any);

            const result = await service.processNextChallenge({
                userId: 'user-123',
                token: null,
                req: createMockRequest(),
            });

            expect(result.authChallengeToken).toBeDefined();
            expect(result.challenge).toBeDefined();
            expect(result.challenge!.type).toBe(ChallengeType.MFA);
            expect(result.challenge!.delivery).toBe(ChallengeDelivery.TOTP);
        });

        it('should return MFA_CONFIG challenge when no MFA methods configured', async () => {
            mfaService.getUserDefaultMfaMethod.mockResolvedValue(null);

            const result = await service.processNextChallenge({
                userId: 'user-123',
                token: null,
                req: createMockRequest(),
            });

            expect(result.challenge!.type).toBe(ChallengeType.MFA_CONFIG);
            expect(result.challenge!.delivery).toBe(ChallengeDelivery.INLINE);
        });

        it('should send OTP for SMS MFA method', async () => {
            const smsMfa = {
                id: 'mfa-sms',
                type: MfaType.SMS,
                isDefault: true,
                identifier: '+1234567890',
                status: MfaStatus.ACTIVE,
            };
            mfaService.getUserDefaultMfaMethod.mockResolvedValue(smsMfa as any);

            const result = await service.processNextChallenge({
                userId: 'user-123',
                token: null,
                req: createMockRequest(),
            });

            expect(mfaService.generateAndSendOtp).toHaveBeenCalledWith('mfa-sms');
            expect(result.challenge!.details).toEqual({ phoneNumber: '+1234567890' });
        });

        it('should proceed to device verification after MFA is verified', async () => {
            const payload = createMockChallengeTokenPayload({
                mfaVerified: true,
                deviceVerified: false,
            });
            jwtService.verifyAsync.mockResolvedValue(payload);
            deviceService.handleDeviceVerification.mockResolvedValue({
                deviceId: 'dev-123',
                isNewDevice: true,
                verificationCode: '12345678',
            });

            const result = await service.processNextChallenge({
                userId: 'user-123',
                token: 'existing-token',
                req: createMockRequest(),
            });

            expect(result.challenge!.type).toBe(ChallengeType.DEVICE_VERIFICATION);
        });

        it('should skip device verification when device is already trusted', async () => {
            const payload = createMockChallengeTokenPayload({
                mfaVerified: true,
                deviceVerified: false,
            });
            jwtService.verifyAsync.mockResolvedValue(payload);
            deviceService.handleDeviceVerification.mockResolvedValue({
                deviceId: 'dev-123',
                isNewDevice: false,
                verificationCode: null,
            });

            const result = await service.processNextChallenge({
                userId: 'user-123',
                token: 'existing-token',
                req: createMockRequest(),
            });

            // Should not return device verification challenge
            expect(result.challenge?.type).not.toBe(ChallengeType.DEVICE_VERIFICATION);
        });

        it('should check password expiration after MFA and device verified', async () => {
            const payload = createMockChallengeTokenPayload({
                mfaVerified: true,
                deviceVerified: true,
            });
            jwtService.verifyAsync.mockResolvedValue(payload);
            passwordHistoryService.checkPasswordExpirationForUser.mockResolvedValue({
                needsChange: true,
                daysRemaining: 0,
            });

            const result = await service.processNextChallenge({
                userId: 'user-123',
                token: 'token',
                req: createMockRequest(),
            });

            expect(result.challenge!.type).toBe(ChallengeType.PASSWORD_CHANGE);
        });

        it('should return no challenge when all checks pass', async () => {
            const payload = createMockChallengeTokenPayload({
                mfaVerified: true,
                deviceVerified: true,
            });
            jwtService.verifyAsync.mockResolvedValue(payload);
            passwordHistoryService.checkPasswordExpirationForUser.mockResolvedValue({
                needsChange: false,
                daysRemaining: 60,
            });

            const result = await service.processNextChallenge({
                userId: 'user-123',
                token: 'token',
                req: createMockRequest(),
            });

            expect(result.challenge).toBeUndefined();
            expect(result.authChallengeToken).toBeDefined();
        });

        it('should throw UnauthorizedException for invalid token', async () => {
            jwtService.verifyAsync.mockRejectedValue(new Error('Invalid'));

            try {
                await service.processNextChallenge({
                    userId: 'user-123',
                    token: 'invalid-token',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(UnauthorizedException);
            }
        });

        it('should skip device check when not required', async () => {
            configService.get.mockImplementation((key: string, defaultValue?: any) => {
                if (key === 'deviceVerificationRequired') return false;
                if (key === 'mfaRequired') return true;
                return defaultValue;
            });
            const payload = createMockChallengeTokenPayload({
                mfaVerified: true,
                deviceVerified: false,
            });
            jwtService.verifyAsync.mockResolvedValue(payload);

            await service.processNextChallenge({
                userId: 'user-123',
                token: 'token',
                req: createMockRequest(),
            });

            expect(deviceService.handleDeviceVerification).not.toHaveBeenCalled();
        });

        it('should throw BadRequestException when device info cannot be verified', async () => {
            const payload = createMockChallengeTokenPayload({
                mfaVerified: true,
                deviceVerified: false,
            });
            jwtService.verifyAsync.mockResolvedValue(payload);
            deviceService.handleDeviceVerification.mockResolvedValue(null);

            try {
                await service.processNextChallenge({
                    userId: 'user-123',
                    token: 'token',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should set password expiration with grace period', async () => {
            const payload = createMockChallengeTokenPayload({
                mfaVerified: true,
                deviceVerified: true,
            });
            jwtService.verifyAsync.mockResolvedValue(payload);
            passwordHistoryService.checkPasswordExpirationForUser.mockResolvedValue({
                needsChange: true,
                daysRemaining: 5,
                inGracePeriod: true,
            });

            const result = await service.processNextChallenge({
                userId: 'user-123',
                token: 'token',
                req: createMockRequest(),
            });

            expect(result.challenge!.reason).toBe(ChallengeReason.EXPIRES);
        });
    });

    describe('verifyOtp', () => {
        it('should verify OTP and process next challenge', async () => {
            const payload = createMockChallengeTokenPayload({ mfaMethodId: 'mfa-123' });
            jwtService.verifyAsync.mockResolvedValue(payload);
            mfaService.verifyMfaMethod.mockResolvedValue(true);

            const result = await service.verifyOtp({
                userId: 'user-123',
                token: 'token',
                code: '123456',
                req: createMockRequest(),
            });

            expect(result.authChallengeToken).toBeDefined();
        });

        it('should throw BadRequestException when mfaMethodId is missing', async () => {
            const payload = createMockChallengeTokenPayload({ mfaMethodId: undefined });
            jwtService.verifyAsync.mockResolvedValue(payload);

            try {
                await service.verifyOtp({
                    userId: 'user-123',
                    token: 'token',
                    code: '123456',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should throw UnauthorizedException when MFA verification fails', async () => {
            const payload = createMockChallengeTokenPayload({ mfaMethodId: 'mfa-123' });
            jwtService.verifyAsync.mockResolvedValue(payload);
            mfaService.verifyMfaMethod.mockResolvedValue(false);

            try {
                await service.verifyOtp({
                    userId: 'user-123',
                    token: 'token',
                    code: 'wrong',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(UnauthorizedException);
            }
        });
    });

    describe('resendOtp', () => {
        it('should resend OTP and return new token', async () => {
            const payload = createMockChallengeTokenPayload({ mfaMethodId: 'mfa-123' });
            jwtService.verifyAsync.mockResolvedValue(payload);

            const result = await service.resendOtp({
                userId: 'user-123',
                token: 'token',
                req: createMockRequest(),
            });

            expect(mfaService.generateAndSendOtp).toHaveBeenCalledWith('mfa-123');
            expect(result.authChallengeToken).toBeDefined();
        });

        it('should throw BadRequestException when mfaMethodId is missing', async () => {
            const payload = createMockChallengeTokenPayload({ mfaMethodId: undefined });
            jwtService.verifyAsync.mockResolvedValue(payload);

            try {
                await service.resendOtp({ userId: 'user-123', token: 'token', req: createMockRequest() });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });
    });

    describe('changeMfaMethod', () => {
        it('should change MFA method and generate OTP for SMS', async () => {
            const payload = createMockChallengeTokenPayload({ mfaMethodId: 'old-mfa' });
            jwtService.verifyAsync.mockResolvedValue(payload);
            mfaService.findById.mockResolvedValue({
                id: 'new-mfa',
                type: MfaType.SMS,
                status: MfaStatus.ACTIVE,
                identifier: '+1234567890',
            } as any);

            const result = await service.changeMfaMethod({
                userId: 'user-123',
                mfaMethodId: 'new-mfa',
                token: 'token',
            });

            expect(mfaService.generateAndSendOtp).toHaveBeenCalledWith('new-mfa');
            expect(result.challenge!.type).toBe(ChallengeType.MFA);
            expect(result.challenge!.delivery).toBe(ChallengeDelivery.SMS);
        });

        it('should not generate OTP for TOTP method', async () => {
            const payload = createMockChallengeTokenPayload();
            jwtService.verifyAsync.mockResolvedValue(payload);
            mfaService.findById.mockResolvedValue({
                id: 'mfa-totp',
                type: MfaType.TOTP,
                status: MfaStatus.ACTIVE,
                identifier: 'totp',
            } as any);

            await service.changeMfaMethod({
                userId: 'user-123',
                mfaMethodId: 'mfa-totp',
                token: 'token',
            });

            expect(mfaService.generateAndSendOtp).not.toHaveBeenCalled();
        });

        it('should throw BadRequestException for invalid MFA method', async () => {
            const payload = createMockChallengeTokenPayload();
            jwtService.verifyAsync.mockResolvedValue(payload);
            mfaService.findById.mockResolvedValue(null);

            try {
                await service.changeMfaMethod({
                    userId: 'user-123',
                    mfaMethodId: 'invalid',
                    token: 'token',
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });
    });

    describe('changePassword', () => {
        it('should set password and process next challenge', async () => {
            const payload = createMockChallengeTokenPayload({
                mfaVerified: true,
                deviceVerified: true,
                passwordChangeRequired: true,
            });
            jwtService.verifyAsync.mockResolvedValue(payload);

            await service.changePassword({
                userId: 'user-123',
                token: 'token',
                newPassword: 'NewPass123!',
                confirmPassword: 'NewPass123!',
                req: createMockRequest(),
            });

            expect(passwordService.setPassword).toHaveBeenCalledWith({
                userId: 'user-123',
                newPassword: 'NewPass123!',
                confirmPassword: 'NewPass123!',
            });
            expect(userService.savePasswordResetToken).toHaveBeenCalledWith('user-123', null);
        });

        it('should throw UnauthorizedException for invalid token', async () => {
            jwtService.verifyAsync.mockRejectedValue(new Error('Invalid'));

            try {
                await service.changePassword({
                    userId: 'user-123',
                    token: 'invalid',
                    newPassword: 'Pass123!',
                    confirmPassword: 'Pass123!',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(UnauthorizedException);
            }
        });
    });

    describe('verifyDevice', () => {
        it('should verify device code and mark as trusted', async () => {
            const payload = createMockChallengeTokenPayload({ mfaVerified: true });
            jwtService.verifyAsync.mockResolvedValue(payload);
            const mockDevice = {
                id: 'dev-123',
                verificationCode: '$2b$10$hashedCode',
            };
            deviceService.findExistingDevice.mockResolvedValue(mockDevice as any);

            const bcrypt = require('bcrypt');
            jest.spyOn(bcrypt, 'compare').mockResolvedValue(true);

            const result = await service.verifyDevice({
                code: '12345678',
                userId: 'user-123',
                token: 'token',
                req: createMockRequest(),
            });

            expect(deviceService.markDeviceTrusted).toHaveBeenCalledWith('dev-123');
            expect(result.authChallengeToken).toBeDefined();
        });

        it('should throw UnauthorizedException when MFA not verified', async () => {
            const payload = createMockChallengeTokenPayload({
                mfaRequired: true,
                mfaVerified: false,
            });
            jwtService.verifyAsync.mockResolvedValue(payload);

            try {
                await service.verifyDevice({
                    code: '12345678',
                    userId: 'user-123',
                    token: 'token',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Verify MFA first');
            }
        });

        it('should throw NotFoundException when no pending device', async () => {
            const payload = createMockChallengeTokenPayload({ mfaVerified: true });
            jwtService.verifyAsync.mockResolvedValue(payload);
            deviceService.findExistingDevice.mockResolvedValue(null);

            try {
                await service.verifyDevice({
                    code: '12345678',
                    userId: 'user-123',
                    token: 'token',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });

        it('should throw BadRequestException for invalid code and log attempt', async () => {
            const payload = createMockChallengeTokenPayload({ mfaVerified: true });
            jwtService.verifyAsync.mockResolvedValue(payload);
            deviceService.findExistingDevice.mockResolvedValue({
                id: 'dev-123',
                verificationCode: '$2b$10$hashedCode',
            } as any);

            const bcrypt = require('bcrypt');
            jest.spyOn(bcrypt, 'compare').mockResolvedValue(false);

            try {
                await service.verifyDevice({
                    code: 'wrongcode',
                    userId: 'user-123',
                    token: 'token',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }

            expect(authLogService.logInvalidDeviceVerification).toHaveBeenCalledTimes(1);
            const logArgs = authLogService.logInvalidDeviceVerification.mock.calls[0];
            expect(logArgs[0]).toBe('user-123');
        });
    });
});

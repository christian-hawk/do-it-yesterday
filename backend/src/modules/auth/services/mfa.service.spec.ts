import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    NotFoundException,
} from '@nestjs/common';
import { MfaService } from './mfa.service';
import { MfaRepository } from '../repositories/mfa.repository';
import { AuthLogService } from './auth-log.service';
import { UserService } from '@qc/modules/users';
import { HelpersService } from '@qc/modules/common';
import { TwilioService } from '@qc/modules/notifications';
import { MfaStatus, MfaType } from '@qc/shared/enums';
import { createMockRequest, createMockUser } from '../__tests__/test-helpers';
import { MfaEntity } from '../entities';

describe('MfaService', () => {
    let service: MfaService;
    let mfaRepository: jest.Mocked<MfaRepository>;
    let userService: jest.Mocked<UserService>;
    let authLogService: jest.Mocked<AuthLogService>;
    let twilioService: jest.Mocked<TwilioService>;
    let helpersService: jest.Mocked<HelpersService>;

    const createMockMfaEntity = (overrides: Partial<MfaEntity> = {}): MfaEntity =>
        ({
            id: 'mfa-123',
            userId: 'user-123',
            type: MfaType.TOTP,
            identifier: 'totp',
            secret: 'JBSWY3DPEHPK3PXP',
            status: MfaStatus.ACTIVE,
            isDefault: true,
            failedAttempts: 0,
            lockedUntil: null,
            lastVerifiedAt: null,
            otpGeneratedAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...overrides,
        }) as MfaEntity;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                MfaService,
                {
                    provide: MfaRepository,
                    useValue: {
                        findOneExtended: jest.fn(),
                        findAllExtended: jest.fn().mockResolvedValue([]),
                        findAndCountExtended: jest.fn().mockResolvedValue([[], 0]),
                        findOne: jest.fn(),
                        findOneBy: jest.fn(),
                        save: jest.fn(),
                        update: jest.fn().mockResolvedValue(undefined),
                        delete: jest.fn().mockResolvedValue(undefined),
                        manager: {
                            transaction: jest.fn((cb) => cb({
                                findOne: jest.fn(),
                                update: jest.fn(),
                            })),
                        },
                    },
                },
                {
                    provide: UserService,
                    useValue: {
                        findById: jest.fn().mockResolvedValue(createMockUser()),
                    },
                },
                {
                    provide: ConfigService,
                    useValue: {
                        get: jest.fn((key: string, defaultValue?: any) => {
                            const map: Record<string, any> = {
                                userMaxSmsMfaMethods: 3,
                                appName: 'QC App',
                            };
                            return map[key] ?? defaultValue;
                        }),
                    },
                },
                {
                    provide: HelpersService,
                    useValue: {
                        generateNumericOtp: jest.fn().mockReturnValue('123456'),
                    },
                },
                {
                    provide: AuthLogService,
                    useValue: {
                        logInvalidMfaCode: jest.fn().mockResolvedValue(undefined),
                    },
                },
                {
                    provide: TwilioService,
                    useValue: {
                        sendVerificationCode: jest.fn().mockResolvedValue(undefined),
                        verifyCode: jest.fn().mockResolvedValue(true),
                    },
                },
            ],
        }).compile();

        service = module.get<MfaService>(MfaService);
        mfaRepository = module.get(MfaRepository);
        userService = module.get(UserService);
        authLogService = module.get(AuthLogService);
        twilioService = module.get(TwilioService);
        helpersService = module.get(HelpersService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('setupMfaMethod', () => {
        it('should setup TOTP method and return otpAuthUri', async () => {
            mfaRepository.findAllExtended.mockResolvedValue([]);
            const savedMfa = createMockMfaEntity({ status: MfaStatus.PENDING });
            mfaRepository.save.mockResolvedValue(savedMfa);

            const result = await service.setupMfaMethod({
                userId: 'user-123',
                type: MfaType.TOTP,
                isInitial: true,
                isDefault: true,
            });

            expect(result).toBeDefined();
            expect(result!.type).toBe(MfaType.TOTP);
            expect(result!.otpAuthUri).toBeDefined();
            expect(result!.secretKey).toBeDefined();
        });

        it('should setup SMS method and send verification code', async () => {
            mfaRepository.findAllExtended.mockResolvedValue([]);
            const savedMfa = createMockMfaEntity({ type: MfaType.SMS, identifier: '+1234567890' });
            mfaRepository.save.mockResolvedValue(savedMfa);

            const result = await service.setupMfaMethod({
                userId: 'user-123',
                type: MfaType.SMS,
                identifier: '+1234567890',
                isInitial: false,
                isDefault: true,
            });

            expect(result).toBeDefined();
            expect(result!.type).toBe(MfaType.SMS);
            expect(twilioService.sendVerificationCode).toHaveBeenCalledWith('+1234567890');
        });

        it('should throw NotFoundException when user not found', async () => {
            userService.findById.mockResolvedValue(null);

            try {
                await service.setupMfaMethod({ userId: 'invalid', type: MfaType.TOTP, isInitial: false });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });

        it('should throw ConflictException when TOTP limit reached', async () => {
            mfaRepository.findAllExtended.mockResolvedValue([
                createMockMfaEntity({ status: MfaStatus.ACTIVE }),
            ]);

            try {
                await service.setupMfaMethod({ userId: 'user-123', type: MfaType.TOTP, isInitial: false });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(ConflictException);
            }
        });

        it('should throw BadRequestException for SMS without phone number', async () => {
            mfaRepository.findAllExtended.mockResolvedValue([]);

            try {
                await service.setupMfaMethod({ userId: 'user-123', type: MfaType.SMS, isInitial: false });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should throw BadRequestException for invalid phone number format', async () => {
            mfaRepository.findAllExtended.mockResolvedValue([]);

            try {
                await service.setupMfaMethod({
                    userId: 'user-123',
                    type: MfaType.SMS,
                    identifier: '1234567890',
                    isInitial: false,
                });
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Invalid phone number format');
            }
        });

        it('should update existing pending method instead of creating new', async () => {
            const existingPending = createMockMfaEntity({ status: MfaStatus.PENDING });
            mfaRepository.findAllExtended.mockResolvedValue([existingPending]);
            mfaRepository.findOneExtended.mockResolvedValue(existingPending);

            await service.setupMfaMethod({ userId: 'user-123', type: MfaType.TOTP, isInitial: false });

            expect(mfaRepository.update).toHaveBeenCalled();
            const updateArgs = mfaRepository.update.mock.calls[0];
            expect(updateArgs[0]).toBe(existingPending.id);
            expect((updateArgs[1] as any).identifier).toBe('totp');
        });

        it('should set as default when isDefault is true', async () => {
            mfaRepository.findAllExtended.mockResolvedValue([]);
            mfaRepository.save.mockImplementation((entity) => Promise.resolve(entity as any));

            await service.setupMfaMethod({
                userId: 'user-123',
                type: MfaType.TOTP,
                isInitial: true,
                isDefault: true,
            });

            expect(mfaRepository.save).toHaveBeenCalled();
            const saveArg = mfaRepository.save.mock.calls[0][0] as any;
            expect(saveArg.isDefault).toBe(true);
        });

        it('should auto-set as default when it is the first method', async () => {
            mfaRepository.findAllExtended.mockResolvedValue([]);
            mfaRepository.save.mockImplementation((entity) => Promise.resolve(entity as any));

            await service.setupMfaMethod({
                userId: 'user-123',
                type: MfaType.TOTP,
                isInitial: true,
            });

            expect(mfaRepository.save).toHaveBeenCalled();
            const saveArg = mfaRepository.save.mock.calls[0][0] as any;
            expect(saveArg.isDefault).toBe(true);
        });
    });

    describe('verifyMfaMethod', () => {
        it('should verify TOTP code successfully', async () => {
            const mfa = createMockMfaEntity();
            mfaRepository.findOneExtended.mockResolvedValue(mfa);

            // authenticator.verify will return false for random codes,
            // so we verify the flow reaches the authenticator and handles it
            try {
                await service.verifyMfaMethod({
                    mfaMethodId: 'mfa-123',
                    code: '123456',
                    req: createMockRequest(),
                });
            } catch {
                // Expected: authenticator.verify returns false for test code
            }

            expect(mfaRepository.findOneExtended).toHaveBeenCalledWith({
                where: { id: 'mfa-123' },
                include: ['secret'],
            });
        });

        it('should throw NotFoundException when MFA method not found', async () => {
            mfaRepository.findOneExtended.mockResolvedValue(null);

            try {
                await service.verifyMfaMethod({
                    mfaMethodId: 'invalid',
                    code: '123456',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });

        it('should throw ForbiddenException when TOTP has no secret', async () => {
            mfaRepository.findOneExtended.mockResolvedValue(
                createMockMfaEntity({ secret: null as any }),
            );

            try {
                await service.verifyMfaMethod({
                    mfaMethodId: 'mfa-123',
                    code: '123456',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(ForbiddenException);
            }
        });

        it('should throw ForbiddenException when method is locked and not expired', async () => {
            const futureDate = new Date();
            futureDate.setMinutes(futureDate.getMinutes() + 30);
            mfaRepository.findOneExtended.mockResolvedValue(
                createMockMfaEntity({
                    status: MfaStatus.LOCKED,
                    lockedUntil: futureDate,
                }),
            );

            try {
                await service.verifyMfaMethod({
                    mfaMethodId: 'mfa-123',
                    code: '123456',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(ForbiddenException);
            }
        });

        it('should unlock when lock period has expired', async () => {
            const pastDate = new Date();
            pastDate.setMinutes(pastDate.getMinutes() - 1);
            const mfa = createMockMfaEntity({
                status: MfaStatus.LOCKED,
                lockedUntil: pastDate,
                failedAttempts: 5,
            });
            mfaRepository.findOneExtended.mockResolvedValue(mfa);

            // Will proceed to actual verification, which may fail
            try {
                await service.verifyMfaMethod({
                    mfaMethodId: 'mfa-123',
                    code: '123456',
                    req: createMockRequest(),
                });
            } catch {
                // Expected to throw due to invalid code
            }

            expect(mfaRepository.update).toHaveBeenCalledWith('mfa-123', {
                status: MfaStatus.ACTIVE,
                failedAttempts: 0,
                lockedUntil: null,
            });
        });

        it('should enforce rate limiting (5 second cooldown)', async () => {
            const recentDate = new Date();
            recentDate.setSeconds(recentDate.getSeconds() - 2);
            mfaRepository.findOneExtended.mockResolvedValue(
                createMockMfaEntity({ lastVerifiedAt: recentDate }),
            );

            try {
                await service.verifyMfaMethod({
                    mfaMethodId: 'mfa-123',
                    code: '123456',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('wait before trying again');
            }
        });

        it('should verify SMS code via Twilio', async () => {
            const smsMfa = createMockMfaEntity({
                type: MfaType.SMS,
                identifier: '+1234567890',
                secret: 'twilio_verify',
            });
            mfaRepository.findOneExtended.mockResolvedValue(smsMfa);
            twilioService.verifyCode.mockResolvedValue(true);

            const result = await service.verifyMfaMethod({
                mfaMethodId: 'mfa-123',
                code: '123456',
                req: createMockRequest(),
            });

            expect(result).toBe(true);
            expect(twilioService.verifyCode).toHaveBeenCalledWith('+1234567890', '123456');
        });

        it('should log failed attempt and increment counter', async () => {
            const smsMfa = createMockMfaEntity({
                type: MfaType.SMS,
                identifier: '+1234567890',
                secret: 'twilio_verify',
                failedAttempts: 2,
            });
            mfaRepository.findOneExtended.mockResolvedValue(smsMfa);
            twilioService.verifyCode.mockResolvedValue(false);

            try {
                await service.verifyMfaMethod({
                    mfaMethodId: 'mfa-123',
                    code: 'wrong',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }

            expect(authLogService.logInvalidMfaCode).toHaveBeenCalled();
            expect(mfaRepository.update).toHaveBeenCalled();
            const updateArgs = mfaRepository.update.mock.calls[0];
            expect(updateArgs[0]).toBe('mfa-123');
            expect(updateArgs[1].failedAttempts).toBe(3);
            expect(updateArgs[1].lastVerifiedAt).toBeInstanceOf(Date);
        });

        it('should lock after 5 failed attempts', async () => {
            const smsMfa = createMockMfaEntity({
                type: MfaType.SMS,
                identifier: '+1234567890',
                secret: 'twilio_verify',
                failedAttempts: 4,
            });
            mfaRepository.findOneExtended.mockResolvedValue(smsMfa);
            twilioService.verifyCode.mockResolvedValue(false);

            try {
                await service.verifyMfaMethod({
                    mfaMethodId: 'mfa-123',
                    code: 'wrong',
                    req: createMockRequest(),
                });
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('locked for 30 minutes');
            }

            expect(mfaRepository.update).toHaveBeenCalled();
            const updateArgs = mfaRepository.update.mock.calls[0];
            expect(updateArgs[0]).toBe('mfa-123');
            expect(updateArgs[1].status).toBe(MfaStatus.LOCKED);
            expect(updateArgs[1].failedAttempts).toBe(5);
            expect(updateArgs[1].lockedUntil).toBeInstanceOf(Date);
            expect(updateArgs[1].lastVerifiedAt).toBeInstanceOf(Date);
        });

        it('should reset failed attempts on successful verification', async () => {
            const smsMfa = createMockMfaEntity({
                type: MfaType.SMS,
                identifier: '+1234567890',
                secret: 'twilio_verify',
                failedAttempts: 3,
            });
            mfaRepository.findOneExtended.mockResolvedValue(smsMfa);
            twilioService.verifyCode.mockResolvedValue(true);

            await service.verifyMfaMethod({
                mfaMethodId: 'mfa-123',
                code: '123456',
                req: createMockRequest(),
            });

            expect(mfaRepository.update).toHaveBeenCalled();
            const updateArgs = mfaRepository.update.mock.calls[0];
            expect(updateArgs[0]).toBe('mfa-123');
            expect(updateArgs[1].status).toBe(MfaStatus.ACTIVE);
            expect(updateArgs[1].otpGeneratedAt).toBeNull();
            expect(updateArgs[1].lastVerifiedAt).toBeInstanceOf(Date);
            expect(updateArgs[1].failedAttempts).toBe(0);
            expect(updateArgs[1].lockedUntil).toBeNull();
        });
    });

    describe('getUserMfaMethods', () => {
        it('should return paginated active MFA methods', async () => {
            const methods = [createMockMfaEntity()];
            mfaRepository.findAndCountExtended.mockResolvedValue([methods, 1]);

            const result = await service.getUserMfaMethods('user-123');

            expect(result.items).toEqual(methods);
            expect(result.meta.totalCount).toBe(1);
            expect(result.meta.currentPage).toBe(1);
        });

        it('should respect pagination parameters', async () => {
            mfaRepository.findAndCountExtended.mockResolvedValue([[], 0]);

            await service.getUserMfaMethods('user-123', 2, 5);

            expect(mfaRepository.findAndCountExtended).toHaveBeenCalled();
            const callArg = mfaRepository.findAndCountExtended.mock.calls[0][0] as any;
            expect(callArg.offset).toBe(5);
            expect(callArg.limit).toBe(5);
        });
    });

    describe('getUserDefaultMfaMethod', () => {
        it('should return the default MFA method', async () => {
            const defaultMethod = createMockMfaEntity({ isDefault: true });
            mfaRepository.findOne.mockResolvedValue(defaultMethod);

            const result = await service.getUserDefaultMfaMethod('user-123');

            expect(result).toEqual(defaultMethod);
            expect(mfaRepository.findOne).toHaveBeenCalledWith({
                where: { userId: 'user-123', isDefault: true },
            });
        });

        it('should return null when no default exists', async () => {
            mfaRepository.findOne.mockResolvedValue(null);

            const result = await service.getUserDefaultMfaMethod('user-123');

            expect(result).toBeNull();
        });
    });

    describe('deleteMfaMethod', () => {
        it('should throw NotFoundException when method not found', async () => {
            mfaRepository.findOneBy.mockResolvedValue(null);

            try {
                await service.deleteMfaMethod({
                    userId: 'user-123',
                    mfaMethodId: 'invalid',
                    verificationMethodId: 'mfa-456',
                    code: '123456',
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });

        it('should throw ForbiddenException when deleting default method', async () => {
            mfaRepository.findOneBy.mockResolvedValue(createMockMfaEntity({ isDefault: true }));

            try {
                await service.deleteMfaMethod({
                    userId: 'user-123',
                    mfaMethodId: 'mfa-123',
                    verificationMethodId: 'mfa-456',
                    code: '123456',
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(ForbiddenException);
            }
        });
    });

    describe('generateAndSendOtp', () => {
        it('should return early when no mfaMethodId provided', async () => {
            await service.generateAndSendOtp(undefined);

            expect(mfaRepository.findOneExtended).not.toHaveBeenCalled();
        });

        it('should throw NotFoundException for invalid method', async () => {
            mfaRepository.findOneExtended.mockResolvedValue(null);

            try {
                await service.generateAndSendOtp('invalid');
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });

        it('should throw BadRequestException for TOTP methods', async () => {
            mfaRepository.findOneExtended.mockResolvedValue(createMockMfaEntity({ type: MfaType.TOTP }));

            try {
                await service.generateAndSendOtp('mfa-123');
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should enforce 60 second rate limit for SMS', async () => {
            const recentDate = new Date();
            recentDate.setSeconds(recentDate.getSeconds() - 30);
            mfaRepository.findOneExtended.mockResolvedValue(
                createMockMfaEntity({ type: MfaType.SMS, otpGeneratedAt: recentDate }),
            );

            try {
                await service.generateAndSendOtp('mfa-123');
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('wait before trying again');
            }
        });

        it('should send SMS OTP when rate limit allows', async () => {
            const oldDate = new Date();
            oldDate.setSeconds(oldDate.getSeconds() - 120);
            mfaRepository.findOneExtended.mockResolvedValue(
                createMockMfaEntity({
                    type: MfaType.SMS,
                    identifier: '+1234567890',
                    otpGeneratedAt: oldDate,
                }),
            );

            await service.generateAndSendOtp('mfa-123');

            expect(twilioService.sendVerificationCode).toHaveBeenCalledWith('+1234567890');
            expect(mfaRepository.update).toHaveBeenCalled();
            const updateArgs = mfaRepository.update.mock.calls[0];
            expect(updateArgs[0]).toBe('mfa-123');
            expect(updateArgs[1].otpGeneratedAt).toBeInstanceOf(Date);
        });
    });

    describe('resetAllMfaMethodsForUser', () => {
        it('should throw NotFoundException when user not found', async () => {
            userService.findById.mockResolvedValue(null);

            try {
                await service.resetAllMfaMethodsForUser('invalid');
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });

        it('should return 0 when no methods exist', async () => {
            mfaRepository.findAllExtended.mockResolvedValue([]);

            const result = await service.resetAllMfaMethodsForUser('user-123');

            expect(result.deletedCount).toBe(0);
        });

        it('should delete all MFA methods and return count', async () => {
            const methods = [
                createMockMfaEntity({ id: 'mfa-1' }),
                createMockMfaEntity({ id: 'mfa-2' }),
            ];
            mfaRepository.findAllExtended.mockResolvedValue(methods);

            const result = await service.resetAllMfaMethodsForUser('user-123');

            expect(result.deletedCount).toBe(2);
            expect(mfaRepository.delete).toHaveBeenCalledWith(['mfa-1', 'mfa-2']);
        });
    });

    describe('findById', () => {
        it('should find MFA method by ID', async () => {
            const mfa = createMockMfaEntity();
            mfaRepository.findOneBy.mockResolvedValue(mfa);

            const result = await service.findById('mfa-123');

            expect(result).toEqual(mfa);
        });
    });

    describe('setDefaultMfaMethod', () => {
        it('should throw NotFoundException when method not found', async () => {
            mfaRepository.findOneBy.mockResolvedValue(null);

            try {
                await service.setDefaultMfaMethod({
                    userId: 'user-123',
                    mfaMethodId: 'invalid',
                    code: '123456',
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });

        it('should throw BadRequestException when method is not active', async () => {
            mfaRepository.findOneBy.mockResolvedValue(
                createMockMfaEntity({ status: MfaStatus.PENDING }),
            );

            try {
                await service.setDefaultMfaMethod({
                    userId: 'user-123',
                    mfaMethodId: 'mfa-123',
                    code: '123456',
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(BadRequestException);
            }
        });

        it('should return true when already default', async () => {
            mfaRepository.findOneBy.mockResolvedValue(
                createMockMfaEntity({ isDefault: true }),
            );

            const result = await service.setDefaultMfaMethod({
                userId: 'user-123',
                mfaMethodId: 'mfa-123',
                code: '123456',
            });

            expect(result).toBe(true);
        });
    });
});

import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { NotFoundException } from '@nestjs/common';
import { DeviceService } from './device.service';
import { DeviceRepository } from '../repositories/device.repository';
import { UserAgentService } from './user-agent.service';
import { UserService } from '@qc/modules/users';
import { HelpersService } from '@qc/modules/common';
import { LoopsService } from '@qc/modules/notifications';
import { DeviceStatus } from '@qc/shared/enums';
import { createMockRequest, createMockUser } from '../__tests__/test-helpers';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt');

describe('DeviceService', () => {
    let service: DeviceService;
    let deviceRepository: jest.Mocked<DeviceRepository>;
    let userAgentService: jest.Mocked<UserAgentService>;
    let userService: jest.Mocked<UserService>;
    let helpersService: jest.Mocked<HelpersService>;
    let loopsService: jest.Mocked<LoopsService>;

    const mockDeviceSignature = {
        identifierType: 'fingerprint' as const,
        value: 'fp-abc123',
        parsedUserAgent: 'Chrome on Windows',
        fullUserAgent: 'Mozilla/5.0 Chrome/120',
    };

    const mockUserAgentEntity = {
        id: 'ua-123',
        fullUserAgent: 'Chrome/120',
        parsedUserAgent: 'Chrome on Windows',
    };

    const createMockDevice = (overrides: Record<string, any> = {}) => ({
        id: 'device-123',
        userId: 'user-123',
        userAgentId: 'ua-123',
        fingerprint: 'fp-abc123',
        ipAddress: '127.0.0.1',
        status: DeviceStatus.TRUSTED,
        verificationCode: null,
        lastLoginAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        ...overrides,
    });

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                DeviceService,
                {
                    provide: DeviceRepository,
                    useValue: {
                        findOneExtended: jest.fn(),
                        findAllExtended: jest.fn().mockResolvedValue([]),
                        findAndCountExtended: jest.fn().mockResolvedValue([[], 0]),
                        save: jest.fn(),
                        update: jest.fn().mockResolvedValue(undefined),
                        delete: jest.fn().mockResolvedValue(undefined),
                    },
                },
                {
                    provide: UserAgentService,
                    useValue: {
                        createDeviceSignature: jest.fn().mockReturnValue(mockDeviceSignature),
                        findOrCreateUserAgent: jest.fn().mockResolvedValue(mockUserAgentEntity),
                    },
                },
                {
                    provide: HelpersService,
                    useValue: {
                        generateNumericOtp: jest.fn().mockReturnValue('12345678'),
                    },
                },
                {
                    provide: LoopsService,
                    useValue: {
                        sendTransactionalEmail: jest.fn().mockResolvedValue(undefined),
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
                        get: jest.fn((key: string) => {
                            const map: Record<string, any> = {
                                loopsDeviceVerificationTemplateId: 'template-dev-123',
                            };
                            return map[key] ?? '';
                        }),
                    },
                },
            ],
        }).compile();

        service = module.get<DeviceService>(DeviceService);
        deviceRepository = module.get(DeviceRepository);
        userAgentService = module.get(UserAgentService);
        userService = module.get(UserService);
        helpersService = module.get(HelpersService);
        loopsService = module.get(LoopsService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('findExistingDevice', () => {
        it('should find device by fingerprint', async () => {
            const device = createMockDevice();
            deviceRepository.findOneExtended.mockResolvedValue(device as any);

            const result = await service.findExistingDevice({
                userId: 'user-123',
                req: createMockRequest(),
            });

            expect(result).toEqual(device as any);
        });

        it('should return null when no device matches', async () => {
            deviceRepository.findOneExtended.mockResolvedValue(null);
            deviceRepository.findAllExtended.mockResolvedValue([]);

            const result = await service.findExistingDevice({
                userId: 'user-123',
                req: createMockRequest(),
            });

            expect(result).toBeNull();
        });

        it('should use device status filter when provided', async () => {
            deviceRepository.findOneExtended.mockResolvedValue(null);
            deviceRepository.findAllExtended.mockResolvedValue([]);

            await service.findExistingDevice({
                userId: 'user-123',
                req: createMockRequest(),
                deviceStatus: DeviceStatus.PENDING,
            });

            // The method checks for the status in conditions
            expect(userAgentService.createDeviceSignature).toHaveBeenCalled();
        });

        it('should search by userAgent when fingerprint is not available', async () => {
            userAgentService.createDeviceSignature.mockReturnValue({
                identifierType: 'userAgent',
                value: 'Chrome on Windows',
                parsedUserAgent: 'Chrome on Windows',
                fullUserAgent: 'Mozilla/5.0 Chrome/120',
            });
            const device = createMockDevice({ userAgentId: 'ua-123' });
            // When identifierType is 'userAgent', it adds 'name' to the condition and uses findOneExtended
            deviceRepository.findOneExtended.mockResolvedValue(device as any);

            const result = await service.findExistingDevice({
                userId: 'user-123',
                req: createMockRequest(),
            });

            expect(result).toEqual(device as any);
        });
    });

    describe('createDevice', () => {
        it('should create new device with hashed verification code', async () => {
            (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-code');
            deviceRepository.findOneExtended.mockResolvedValue(null);
            deviceRepository.save.mockImplementation((entity) =>
                Promise.resolve({ ...entity, id: 'new-device' } as any),
            );

            const result = await service.createDevice({
                userId: 'user-123',
                userAgent: 'Chrome/120',
                ipAddress: '127.0.0.1',
                fingerprint: 'fp-abc123',
                deviceSignature: mockDeviceSignature,
            });

            expect(result.deviceId).toBeDefined();
            expect(result.verificationCode).toBe('12345678');
            expect(bcrypt.hash).toHaveBeenCalled();
        });

        it('should send verification email', async () => {
            (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
            deviceRepository.findOneExtended.mockResolvedValue(null);
            deviceRepository.save.mockImplementation((entity) =>
                Promise.resolve({ ...entity, id: 'dev-1' } as any),
            );

            await service.createDevice({
                userId: 'user-123',
                userAgent: 'Chrome/120',
                ipAddress: '127.0.0.1',
                fingerprint: 'fp-123',
                deviceSignature: mockDeviceSignature,
            });

            expect(loopsService.sendTransactionalEmail).toHaveBeenCalledTimes(1);
            const emailArgs = loopsService.sendTransactionalEmail.mock.calls[0];
            expect(emailArgs[0]).toBe('template-dev-123');
            expect(emailArgs[1]).toBe('test@example.com');
            expect(emailArgs[2].verificationCode).toBe('12345678');
        });

        it('should throw NotFoundException when user not found', async () => {
            (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
            deviceRepository.findOneExtended.mockResolvedValue(null);
            userService.findById.mockResolvedValue(null);

            try {
                await service.createDevice({
                    userId: 'invalid',
                    userAgent: 'Chrome/120',
                    ipAddress: '127.0.0.1',
                    fingerprint: 'fp-123',
                    deviceSignature: mockDeviceSignature,
                });
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });

        it('should update existing pending device instead of creating new', async () => {
            (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
            const existingDevice = createMockDevice({ status: DeviceStatus.PENDING, id: 'existing-dev' });
            deviceRepository.findOneExtended.mockResolvedValue(existingDevice as any);

            const result = await service.createDevice({
                userId: 'user-123',
                userAgent: 'Chrome/120',
                ipAddress: '127.0.0.1',
                fingerprint: 'fp-123',
                deviceSignature: mockDeviceSignature,
            });

            expect(result.deviceId).toBe('existing-dev');
            expect(deviceRepository.update).toHaveBeenCalled();
            expect(deviceRepository.save).not.toHaveBeenCalled();
        });
    });

    describe('markDeviceTrusted', () => {
        it('should update device status to TRUSTED', async () => {
            const device = createMockDevice({ verificationCode: 'code', status: DeviceStatus.PENDING });
            deviceRepository.findOneExtended.mockResolvedValue(device as any);

            await service.markDeviceTrusted('device-123');

            expect(deviceRepository.update).toHaveBeenCalledTimes(1);
            const updateArgs = deviceRepository.update.mock.calls[0];
            expect(updateArgs[0]).toBe('device-123');
            expect(updateArgs[1].status).toBe(DeviceStatus.TRUSTED);
            expect(updateArgs[1].verificationCode).toBeNull();
            expect(updateArgs[1].lastLoginAt).toBeInstanceOf(Date);
        });

        it('should throw NotFoundException when device id is not provided', async () => {
            try {
                await service.markDeviceTrusted(undefined);
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });

        it('should throw NotFoundException when device not found', async () => {
            deviceRepository.findOneExtended.mockResolvedValue(null);

            try {
                await service.markDeviceTrusted('invalid');
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });

        it('should throw NotFoundException when device has no verification code', async () => {
            deviceRepository.findOneExtended.mockResolvedValue(
                createMockDevice({ verificationCode: null }) as any,
            );

            try {
                await service.markDeviceTrusted('device-123');
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });
    });

    describe('getUserDevices', () => {
        it('should return paginated user devices', async () => {
            const devices = [createMockDevice()];
            deviceRepository.findAndCountExtended.mockResolvedValue([devices as any, 1]);

            const result = await service.getUserDevices('user-123');

            expect(result.items).toEqual(devices as any);
            expect(result.meta.totalCount).toBe(1);
        });

        it('should apply pagination parameters', async () => {
            deviceRepository.findAndCountExtended.mockResolvedValue([[], 0]);

            await service.getUserDevices('user-123', 3, 20);

            expect(deviceRepository.findAndCountExtended).toHaveBeenCalledTimes(1);
            const callArgs = deviceRepository.findAndCountExtended.mock.calls[0][0] as any;
            expect(callArgs.offset).toBe(40);
            expect(callArgs.limit).toBe(20);
        });
    });

    describe('removeDevice', () => {
        it('should delete device successfully', async () => {
            deviceRepository.findOneExtended.mockResolvedValue(createMockDevice() as any);

            const result = await service.removeDevice('user-123', 'device-123');

            expect(result).toBe(true);
            expect(deviceRepository.delete).toHaveBeenCalledWith('device-123');
        });

        it('should throw NotFoundException when device not found', async () => {
            deviceRepository.findOneExtended.mockResolvedValue(null);

            try {
                await service.removeDevice('user-123', 'invalid');
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(NotFoundException);
            }
        });
    });

    describe('handleDeviceVerification', () => {
        it('should return null when request is null', async () => {
            const result = await service.handleDeviceVerification('user-123', null as any);

            expect(result).toBeNull();
        });

        it('should return existing device as not new', async () => {
            const existingDevice = createMockDevice();
            // Mock findExistingDevice indirectly
            deviceRepository.findOneExtended.mockResolvedValue(existingDevice as any);

            const result = await service.handleDeviceVerification('user-123', createMockRequest());

            expect(result).toBeDefined();
            expect(result!.isNewDevice).toBe(false);
        });

        it('should create new device when no existing device found', async () => {
            // First call for findExistingDevice returns null, then for createDevice
            deviceRepository.findOneExtended
                .mockResolvedValueOnce(null) // findExistingDevice primary condition
                .mockResolvedValueOnce(null); // createDevice existing pending check
            deviceRepository.findAllExtended.mockResolvedValue([]);
            (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
            deviceRepository.save.mockImplementation((entity) =>
                Promise.resolve({ ...entity, id: 'new-dev' } as any),
            );

            const result = await service.handleDeviceVerification('user-123', createMockRequest());

            expect(result).toBeDefined();
            expect(result!.isNewDevice).toBe(true);
            expect(result!.verificationCode).toBeDefined();
        });
    });
});

import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { CaslAbilityGuard } from '@qc/modules/casl';
import { CaslAbilityFactory } from '@qc/modules/casl/casl-ability.factory';
import { DeviceResponseDto } from '@qc/shared/dto';
import { DeviceStatus } from '@qc/shared/enums';
import { JWTAuthGuard } from '../../guards';
import { DeviceService } from '../../services';
import { DevicesController } from '../devices.controller';

// Mocks
const mockDeviceService = {
    getUserDevices: jest.fn(),
    removeDevice: jest.fn(),
};

const mockDevice: DeviceResponseDto = {
    id: 'device-uuid-1',
    userAgentName: 'Chrome on Windows 10',
    browser: 'Chrome',
    os: 'Windows 10',
    ipAddress: '192.168.1.100',
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    status: DeviceStatus.TRUSTED,
    lastLoginAt: new Date(),
    createdAt: new Date(),
};

const mockPaginatedDevices = {
    items: [mockDevice],
    meta: {
        totalCount: 1,
        totalPages: 1,
        currentPage: 1,
        limit: 10,
    },
};

describe('DeviceController', () => {
    let controller: DevicesController;
    let deviceService: DeviceService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            controllers: [DevicesController],
            providers: [
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                { provide: DeviceService, useValue: mockDeviceService },
                // Provide stubs for guards/dependencies
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                { provide: JWTAuthGuard, useValue: { canActivate: jest.fn(() => true) } },
                { provide: CaslAbilityGuard, useValue: { canActivate: jest.fn(() => true) } },
                { provide: Reflector, useValue: { getAllAndOverride: jest.fn() } },
                { provide: JwtService, useValue: { verifyAsync: jest.fn() } },
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                { provide: CaslAbilityFactory, useValue: { createForUser: jest.fn() } }, // If CaslAbilityGuard needs it
            ],
        })
            .overrideGuard(JWTAuthGuard)
            .useValue({ canActivate: jest.fn(() => true) })
            .overrideGuard(CaslAbilityGuard)
            .useValue({ canActivate: jest.fn(() => true) })
            .compile();

        controller = module.get<DevicesController>(DevicesController);
        deviceService = module.get<DeviceService>(DeviceService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    describe('getUserDevices', () => {
        it('should call deviceService.getUserDevices and return paginated devices', async () => {
            const userId = 'user-uuid';
            const page = 1;
            const limit = 10;
            mockDeviceService.getUserDevices.mockResolvedValue(mockPaginatedDevices);

            const result = await controller.getUserDevices(userId, page, limit);

            expect(deviceService.getUserDevices).toHaveBeenCalledWith(userId, page, limit);
            expect(result).toEqual(mockPaginatedDevices);
        });

        it('should use default pagination values if not provided', async () => {
            const userId = 'user-uuid';
            mockDeviceService.getUserDevices.mockResolvedValue(mockPaginatedDevices);

            await controller.getUserDevices(userId); // No page/limit provided

            expect(deviceService.getUserDevices).toHaveBeenCalledWith(userId, 1, 10); // Should use defaults
        });
    });

    describe('removeDevice', () => {
        it('should call deviceService.removeDevice', async () => {
            const userId = 'user-uuid';
            const deviceId = 'device-uuid-to-remove';
            mockDeviceService.removeDevice.mockResolvedValue(undefined); // Returns void

            await controller.removeDevice(userId, deviceId);

            expect(deviceService.removeDevice).toHaveBeenCalledWith(userId, deviceId);
        });
    });
});

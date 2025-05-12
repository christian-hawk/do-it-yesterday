import { Test, TestingModule } from '@nestjs/testing';
import { MfaMethodsController } from '../mfa-methods.controller';
import { MfaService } from '../../services';
import { MfaSetupRequestDto, MfaSetupResponseDto, MfaVerifyRequestDto } from '../../dto';
import { MfaType } from '../../enums';
import { JWTAuthGuard } from '../../guards';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';

// Mocks
const mockMfaService = {
    setupMfaMethod: jest.fn(),
    verifyMfaMethod: jest.fn(),
    getUserMfaMethods: jest.fn(),
};

const mockMfaSetupResponse: MfaSetupResponseDto = {
    id: 'mfa-method-uuid',
    methodType: MfaType.TOTP,
    otpAuthUri: 'otpauth://totp/Example:user@example.com?secret=SECRET&issuer=QC%20App',
    secretKey: 'SECRET',
};

const mockMfaMethod = {
    id: 'mfa-method-uuid',
    userId: 'user-uuid',
    type: MfaType.TOTP,
    identifier: 'totp',
    status: 'Active',
    isDefault: true,
    createdAt: new Date(),
    updatedAt: new Date(),
};

describe('MfaMethodsController', () => {
    let controller: MfaMethodsController;
    let mfaService: MfaService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            controllers: [MfaMethodsController],
            providers: [
                { provide: MfaService, useValue: mockMfaService },
                // Provide stubs for guard dependencies
                { provide: JWTAuthGuard, useValue: { canActivate: jest.fn(() => true) } },
                { provide: Reflector, useValue: { getAllAndOverride: jest.fn() } },
                { provide: JwtService, useValue: { verifyAsync: jest.fn() } },
            ],
        })
            .overrideGuard(JWTAuthGuard)
            .useValue({ canActivate: jest.fn(() => true) })
            .compile();

        controller = module.get<MfaMethodsController>(MfaMethodsController);
        mfaService = module.get<MfaService>(MfaService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    describe('setupMfaMethod', () => {
        it('should call mfaService.setupMfaMethod and return setup details', async () => {
            const userId = 'user-uuid';
            const setupDto: MfaSetupRequestDto = { type: MfaType.TOTP };
            mockMfaService.setupMfaMethod.mockResolvedValue(mockMfaSetupResponse);

            const result = await controller.setupMfaMethod(userId, setupDto);

            expect(mfaService.setupMfaMethod).toHaveBeenCalledWith({
                userId,
                type: setupDto.type,
                identifier: setupDto.identifier,
                isInitial: false, // isInitial is explicitly false here
            });
            expect(result).toBeInstanceOf(Object);
            expect(result.id).toEqual(mockMfaSetupResponse.id);
            expect(result.methodType).toEqual(mockMfaSetupResponse.methodType);
            expect(result.otpAuthUri).toEqual(mockMfaSetupResponse.otpAuthUri);
        });
    });

    describe('verifyMfaMethod', () => {
        it('should call mfaService.verifyMfaMethod and return success status', async () => {
            const mfaMethodId = 'mfa-method-uuid';
            const verifyDto: MfaVerifyRequestDto = { code: '123456' };
            mockMfaService.verifyMfaMethod.mockResolvedValue(true);

            const result = await controller.verifyMfaMethod(verifyDto, mfaMethodId);

            expect(mfaService.verifyMfaMethod).toHaveBeenCalledWith({
                mfaMethodId,
                code: verifyDto.code,
            });
            expect(result).toEqual({ success: true });
        });

        it('should return { success: false } if verification fails', async () => {
            const mfaMethodId = 'mfa-method-uuid';
            const verifyDto: MfaVerifyRequestDto = { code: 'wrong-code' };
            mockMfaService.verifyMfaMethod.mockResolvedValue(false);

            const result = await controller.verifyMfaMethod(verifyDto, mfaMethodId);

            expect(mfaService.verifyMfaMethod).toHaveBeenCalledWith({
                mfaMethodId,
                code: verifyDto.code,
            });
            expect(result).toEqual({ success: false });
        });
    });

    describe('getMfaMethods', () => {
        it('should call mfaService.getUserMfaMethods and return a list of methods', async () => {
            const userId = 'user-uuid';
            const mockMethodsList = [mockMfaMethod];
            mockMfaService.getUserMfaMethods.mockResolvedValue(mockMethodsList);

            const result = await controller.getMfaMethods(userId);

            expect(mfaService.getUserMfaMethods).toHaveBeenCalledWith(userId);
            expect(result).toEqual(mockMethodsList);
        });
    });
});

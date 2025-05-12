// modules/auth/controllers/challenge.controller.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { ChallengeController } from '../challenge.controller';
import { DeviceService, MfaService } from '../../services';
import { JWTService } from '@qc/modules/common';
import { ConfigService } from '@nestjs/config';
import {
    ChallengeDeviceVerifyRequestDto,
    ChallengeInitMFARequestDto,
    ChallengeResponseDto,
    ChallengeVerifyMFARequestDto,
} from '../../dto';
import { ChallengeDelivery, ChallengeReason, ChallengeType, MfaType } from '../../enums';
import { Request } from 'express';
import { ForbiddenException } from '@nestjs/common';
import { JWTAuthGuard } from '../../guards';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthChallengeTokenPayload } from '../../interfaces';

// Mocks
const mockDeviceService = {
    verifyDevice: jest.fn(),
};

const mockMfaService = {
    setupMfaMethod: jest.fn(),
    verifyOTP: jest.fn(),
    getChallengeType: jest.fn(),
};

const mockJwtService = {
    verifyAsync: jest.fn(),
    signAsync: jest.fn(),
};

const mockConfigService = {
    get: jest.fn(),
};

const mockChallengeResponse: ChallengeResponseDto = {
    authChallengeToken: 'newChallengeToken',
    challenge: undefined,
};

const mockChallengeTokenPayload: AuthChallengeTokenPayload = {
    sub: 'user-uuid',
    mfaRequired: true,
    mfaConfigured: false,
    mfaVerified: false,
    deviceVerified: false,
    iat: 1,
    exp: 1000,
};

describe('ChallengeController', () => {
    let controller: ChallengeController;
    let deviceService: DeviceService;
    let mfaService: MfaService;
    let jwtInternalService: JWTService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            controllers: [ChallengeController],
            providers: [
                { provide: DeviceService, useValue: mockDeviceService },
                { provide: MfaService, useValue: mockMfaService },
                { provide: JWTService, useValue: mockJwtService },
                { provide: ConfigService, useValue: mockConfigService },
                { provide: JWTAuthGuard, useValue: { canActivate: jest.fn(() => true) } },
                { provide: Reflector, useValue: { getAllAndOverride: jest.fn() } },
                { provide: JwtService, useValue: { verifyAsync: jest.fn() } },
            ],
        })
            .overrideGuard(JWTAuthGuard)
            .useValue({ canActivate: jest.fn(() => true) })
            .compile();

        controller = module.get<ChallengeController>(ChallengeController);
        deviceService = module.get<DeviceService>(DeviceService);
        mfaService = module.get<MfaService>(MfaService);
        jwtInternalService = module.get<JWTService>(JWTService);

        mockConfigService.get.mockImplementation((key: string) => {
            if (key === 'AUTH_SESSION_TOKEN_EXPIRATION') return '10m';
            return undefined;
        });
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    describe('initMfaMethod', () => {
        it('should throw ForbiddenException if not a challenge token', async () => {
            const userId = 'user-uuid';
            const token = 'not-a-challenge-token';
            const setupDto: ChallengeInitMFARequestDto = { type: MfaType.TOTP };
            const isChallenge = false;

            await expect(controller.initMfaMethod(userId, isChallenge, token, setupDto)).rejects.toThrow(
                ForbiddenException,
            );
            expect(mfaService.setupMfaMethod).not.toHaveBeenCalled();
        });

        it('should call mfaService.setupMfaMethod, generate new token and return challenge response', async () => {
            const userId = 'user-uuid';
            const token = 'challenge-token';
            const setupDto: ChallengeInitMFARequestDto = { type: MfaType.TOTP };
            const isChallenge = true;
            const mfaResult = { id: 'mfa-uuid', type: MfaType.TOTP };
            const newSignedToken = 'new-signed-challenge-token';

            mockMfaService.setupMfaMethod.mockResolvedValue(mfaResult);
            mockJwtService.verifyAsync.mockResolvedValue(mockChallengeTokenPayload);
            mockMfaService.getChallengeType.mockReturnValue(ChallengeDelivery.TOTP);
            mockJwtService.signAsync.mockResolvedValue(newSignedToken);

            const result = await controller.initMfaMethod(userId, isChallenge, token, setupDto);

            expect(mfaService.setupMfaMethod).toHaveBeenCalledWith({
                userId,
                type: setupDto.type,
                identifier: setupDto.identifier,
                isInitial: true,
            });
            expect(jwtInternalService.verifyAsync).toHaveBeenCalledWith(token);
            const expectedNewPayload = { ...mockChallengeTokenPayload };
            delete expectedNewPayload.exp;
            delete expectedNewPayload.iat;
            expectedNewPayload.mfaConfigured = true;
            expectedNewPayload.mfaMethodId = mfaResult.id;
            expect(jwtInternalService.signAsync).toHaveBeenCalledWith(expectedNewPayload, '10m');
            expect(mfaService.getChallengeType).toHaveBeenCalledWith(mfaResult.type);

            expect(result).toBeInstanceOf(Object);
            expect(result.authChallengeToken).toEqual(newSignedToken);
            expect(result.challenge).toEqual({
                type: ChallengeType.MFA,
                reason: ChallengeReason.REQUIRED,
                delivery: ChallengeDelivery.TOTP,
            });
        });
    });

    describe('verifyOTP', () => {
        it('should call mfaService.verifyOTP and return challenge response', async () => {
            const userId = 'user-uuid';
            const token = 'challenge-token';
            const verifyDto: ChallengeVerifyMFARequestDto = { code: '123456' };
            const mockRequest = {} as Request;
            mockMfaService.verifyOTP.mockResolvedValue(mockChallengeResponse);

            const result = await controller.verifyOTP(userId, token, verifyDto, mockRequest);

            expect(mfaService.verifyOTP).toHaveBeenCalledWith({
                userId,
                token,
                code: verifyDto.code,
                req: mockRequest,
            });
            expect(result).toBeInstanceOf(Object);
            expect(result.authChallengeToken).toEqual(mockChallengeResponse.authChallengeToken);
            expect(result.challenge).toEqual(mockChallengeResponse.challenge);
        });
    });

    describe('verifyDevice', () => {
        it('should call deviceService.verifyDevice and return challenge response', async () => {
            const userId = 'user-uuid';
            const token = 'challenge-token';
            const verifyDto: ChallengeDeviceVerifyRequestDto = { code: 'device-code' };
            const mockRequest = {} as Request;
            mockDeviceService.verifyDevice.mockResolvedValue(mockChallengeResponse);

            const result = await controller.verifyDevice(userId, token, verifyDto, mockRequest);

            expect(deviceService.verifyDevice).toHaveBeenCalledWith({
                code: verifyDto.code,
                userId,
                token,
                req: mockRequest,
            });
            expect(result).toBeInstanceOf(Object);
            expect(result.authChallengeToken).toEqual(mockChallengeResponse.authChallengeToken);
            expect(result.challenge).toEqual(mockChallengeResponse.challenge);
        });
    });
});

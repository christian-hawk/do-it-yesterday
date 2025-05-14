import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './../auth.controller';
import { AuthService } from '../../services';
import {
    LoginResponseDto,
    RefreshTokenRequestDto,
    RefreshTokenResponseDto,
    PasswordRemindRequestDto,
    PasswordResetRequestDto,
} from '@qc/shared/dto';
import { UserRole, UserStatus } from '@qc/shared/enums';
import { UserBasicInfo } from '@qc/modules/users';
import { Request } from 'express';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JWTAuthGuard, LocalAuthGuard } from '../../guards';

// Mock data
const mockUser: UserBasicInfo = {
    id: 'user-uuid',
    email: 'test@example.com',
    role: UserRole.USER,
    status: UserStatus.ACTIVE,
};

const mockLoginResponse: LoginResponseDto = {
    accessToken: 'mockAccessToken',
    refreshToken: 'mockRefreshToken',
};

const mockRefreshResponse: RefreshTokenResponseDto = {
    accessToken: 'newMockAccessToken',
    refreshToken: 'newMockRefreshToken',
};

// Mock services
const mockAuthService = {
    login: jest.fn(),
    loginComplete: jest.fn(),
    logout: jest.fn(),
    refreshTokens: jest.fn(),
    remindPassword: jest.fn(),
    resetPassword: jest.fn(),
    changePassword: jest.fn(),
    validateUser: jest.fn(), // Needed by guards potentially, although guards aren't executed in unit tests
};

describe('AuthController', () => {
    let controller: AuthController;
    let authService: AuthService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            controllers: [AuthController],
            providers: [
                { provide: AuthService, useValue: mockAuthService },
                { provide: LocalAuthGuard, useValue: { canActivate: jest.fn(() => true) } },
                { provide: JWTAuthGuard, useValue: { canActivate: jest.fn(() => true) } },
                { provide: Reflector, useValue: { getAllAndOverride: jest.fn() } },
                { provide: JwtService, useValue: { verifyAsync: jest.fn() } },
            ],
        })
            .overrideGuard(LocalAuthGuard)
            .useValue({ canActivate: jest.fn(() => true) })
            .overrideGuard(JWTAuthGuard)
            .useValue({ canActivate: jest.fn(() => true) })
            .compile();

        controller = module.get<AuthController>(AuthController);
        authService = module.get<AuthService>(AuthService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    describe('login', () => {
        it('should call authService.login and return tokens', async () => {
            const mockRequest = { user: mockUser } as unknown as Request;
            mockAuthService.login.mockResolvedValue(mockLoginResponse);

            const result = await controller.login(mockRequest);

            expect(authService.login).toHaveBeenCalledWith(mockUser, mockRequest);
            expect(result).toBeInstanceOf(Object); // plainToInstance returns an object
            expect(result.accessToken).toEqual(mockLoginResponse.accessToken);
            expect(result.refreshToken).toEqual(mockLoginResponse.refreshToken);
        });
    });

    describe('loginComplete', () => {
        it('should call authService.loginComplete and return tokens', async () => {
            const userId = 'user-uuid';
            const token = 'challenge-token';
            mockAuthService.loginComplete.mockResolvedValue(mockLoginResponse);

            const result = await controller.loginComplete(userId, token);

            expect(authService.loginComplete).toHaveBeenCalledWith({ userId, token });
            expect(result).toBeInstanceOf(Object);
            expect(result.accessToken).toEqual(mockLoginResponse.accessToken);
            expect(result.refreshToken).toEqual(mockLoginResponse.refreshToken);
        });
    });

    describe('logout', () => {
        it('should call authService.logout', async () => {
            const userId = 'user-uuid';
            mockAuthService.logout.mockResolvedValue(undefined); // logout returns void

            await controller.logout(userId);

            expect(authService.logout).toHaveBeenCalledWith(userId);
        });
    });

    describe('refreshTokens', () => {
        it('should call authService.refreshTokens and return new tokens', async () => {
            const refreshTokenDto: RefreshTokenRequestDto = { refreshToken: 'oldRefreshToken' };
            mockAuthService.refreshTokens.mockResolvedValue(mockRefreshResponse);

            const result = await controller.refreshTokens(refreshTokenDto);

            expect(authService.refreshTokens).toHaveBeenCalledWith({ refreshToken: refreshTokenDto.refreshToken });
            expect(result).toBeInstanceOf(Object);
            expect(result.accessToken).toEqual(mockRefreshResponse.accessToken);
            expect(result.refreshToken).toEqual(mockRefreshResponse.refreshToken);
        });
    });

    describe('forgotPassword', () => {
        it('should call authService.remindPassword', async () => {
            const remindDto: PasswordRemindRequestDto = { email: 'test@example.com' };
            mockAuthService.remindPassword.mockResolvedValue(undefined);

            await controller.forgotPassword(remindDto);

            expect(authService.remindPassword).toHaveBeenCalledWith({ email: remindDto.email });
        });
    });

    describe('resetPassword', () => {
        it('should call authService.resetPassword', async () => {
            const resetDto: PasswordResetRequestDto = { token: 'reset-token', newPassword: 'newPassword123!' };
            mockAuthService.resetPassword.mockResolvedValue(undefined);

            await controller.resetPassword(resetDto);

            expect(authService.resetPassword).toHaveBeenCalledWith({
                token: resetDto.token,
                newPassword: resetDto.newPassword,
            });
        });
    });

    describe('changePassword', () => {
        it('should call authService.changePassword', async () => {
            const userId = 'user-uuid';
            const changeDto = { currentPassword: 'oldPassword', newPassword: 'newPassword123!' };
            mockAuthService.changePassword.mockResolvedValue(undefined);

            await controller.changePassword(userId, changeDto);

            expect(authService.changePassword).toHaveBeenCalledWith(
                userId,
                changeDto.currentPassword,
                changeDto.newPassword,
            );
        });
    });
});

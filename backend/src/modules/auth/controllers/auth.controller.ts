import { Body, Controller, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiResourceResponse } from '@qc/modules/common';
import { UserBasicInfo, UserRole } from '@qc/modules/users';
import { plainToInstance } from 'class-transformer';
import { Request } from 'express';
import { GetCurrentUserId, Public, RestrictRoles } from '../decorators';
import {
    LoginRequestDto,
    LoginResponseDto,
    LoginWithMfaRequestDto,
    RefreshTokenRequestDto,
    RefreshTokenResponseDto,
    RemindPasswordRequestDto,
    ResetPasswordRequestDto,
} from '../dto';
import { JwtAuthGuard, LocalAuthGuard } from '../guards';
import { AuthTokens } from '../interfaces';
import { AuthService } from '../services';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    @Public()
    @UseGuards(LocalAuthGuard)
    @Post('login')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Log in a user' })
    @ApiBody({ type: LoginRequestDto })
    @ApiResourceResponse(LoginResponseDto, {
        description: 'User successfully logged in.',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized (invalid credentials).' })
    async login(@Req() req: Request): Promise<LoginResponseDto> {
        const result = await this.authService.login(req.user as UserBasicInfo, req);
        return plainToInstance(LoginResponseDto, result, {
            excludeExtraneousValues: true,
        });
    }

    @Public()
    @Post('login/mfa')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Complete login with MFA verification' })
    @ApiBody({ type: LoginWithMfaRequestDto })
    @ApiResourceResponse(LoginResponseDto, {
        description: 'MFA verification successful and user logged in.',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized (invalid MFA code).' })
    async loginWithMfa(
        @Body() { temporaryToken, mfaMethodId, code }: LoginWithMfaRequestDto,
        @Req() req: Request,
    ): Promise<LoginResponseDto> {
        return plainToInstance(
            LoginResponseDto,
            await this.authService.loginWithMfa(temporaryToken, mfaMethodId, code, req),
            { excludeExtraneousValues: true },
        );
    }

    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    @Post('logout')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Log out the current user' })
    @ApiResponse({ status: 204, description: 'Successfully logged out.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    async logout(@GetCurrentUserId() userId: string): Promise<void> {
        await this.authService.logout(userId);
    }

    @Public()
    @Post('refresh')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Refresh authentication tokens' })
    @ApiBody({ type: RefreshTokenRequestDto })
    @ApiResponse({ status: 200, description: 'Tokens successfully refreshed.', type: RefreshTokenResponseDto })
    @ApiResponse({ status: 403, description: 'Forbidden (invalid refresh token).' })
    async refreshTokens(@Body() { refreshToken }: RefreshTokenRequestDto): Promise<RefreshTokenResponseDto> {
        return plainToInstance(RefreshTokenResponseDto, await this.authService.refreshTokens({ refreshToken }), {
            excludeExtraneousValues: true,
        });
    }

    @Public()
    @Post('password/request')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Request a password reset' })
    @ApiBody({ type: RemindPasswordRequestDto })
    @ApiResponse({ status: 204, description: 'If email exists, password reset instructions sent.' })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    async forgotPassword(@Body() { email }: RemindPasswordRequestDto): Promise<void> {
        await this.authService.remindPassword({ email });
    }

    @Public()
    @Post('password/reset')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Reset password using a token' })
    @ApiBody({ type: ResetPasswordRequestDto })
    @ApiResponse({ status: 204, description: 'Password successfully reset.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid token, expired token, or validation failed).' })
    async resetPassword(@Body() { token, newPassword }: ResetPasswordRequestDto): Promise<void> {
        await this.authService.resetPassword({ token, newPassword });
    }

    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    @Post('password/change')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Change password (requires current password)' })
    @ApiResponse({ status: 204, description: 'Password successfully changed.' })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 401, description: 'Unauthorized (invalid current password).' })
    async changePassword(
        @GetCurrentUserId() userId: string,
        @Body() { currentPassword, newPassword }: { currentPassword: string; newPassword: string },
    ): Promise<void> {
        await this.authService.changePassword(userId, currentPassword, newPassword);
    }

    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    @RestrictRoles(UserRole.ADMIN)
    @Post('admin/password/reset')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Admin reset user password' })
    @ApiResponse({ status: 200, description: 'Password successfully reset.' })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 403, description: 'Forbidden (insufficient privileges).' })
    async adminResetPassword(
        @GetCurrentUserId() adminUserId: string,
        @Body() { userId, reason }: { userId: string; reason: string },
    ): Promise<{ temporaryPassword: string }> {
        const temporaryPassword = await this.authService.adminResetPassword(adminUserId, userId, reason);
        return { temporaryPassword };
    }
}

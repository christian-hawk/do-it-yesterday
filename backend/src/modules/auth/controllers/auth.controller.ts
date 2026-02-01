import { Body, Controller, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ApiResourceResponse } from '@qc/modules/common';
import { UserBasicInfo } from '@qc/modules/users';
import {
    ChallengeBaseResponseDto,
    LoginRequestDto,
    LoginResponseDto,
    PasswordChangeRequestDto,
    PasswordRemindRequestDto,
    PasswordResetRequestDto,
    RefreshTokenRequestDto,
    RefreshTokenResponseDto,
} from '@qc/shared/dto/backend';
import { plainToInstance } from 'class-transformer';
import { Request } from 'express';
import { AcceptsAuthChallengeToken, AuthInfo, Public } from '../decorators';
import { JWTAuthGuard, LocalAuthGuard } from '../guards';
import { AuthService, PasswordService } from '../services';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
    constructor(
        private readonly authService: AuthService,
        private readonly passwordService: PasswordService,
    ) {}

    @Public()
    @UseGuards(LocalAuthGuard)
    @Throttle({ default: { limit: 9999, ttl: 60000 } }) // NOTE: raised for perf testing — restore to 5 for production
    @Post('login')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Log in a user' })
    @ApiBody({ type: LoginRequestDto })
    @ApiResourceResponse(LoginResponseDto, {
        description: 'User successfully logged in.',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized (invalid credentials).' })
    async login(@Body() { rememberMe }: LoginRequestDto, @Req() req: Request): Promise<LoginResponseDto> {
        const result = await this.authService.login(req.user as UserBasicInfo, req, rememberMe);
        return plainToInstance(LoginResponseDto, result, {
            excludeExtraneousValues: true,
        });
    }

    @Post('login/complete')
    @HttpCode(HttpStatus.OK)
    @UseGuards(JWTAuthGuard)
    @AcceptsAuthChallengeToken()
    @ApiOperation({ summary: 'Complete login with MFA verification' })
    @ApiResourceResponse(LoginResponseDto, {
        description: 'MFA verification successful and user logged in.',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized (invalid MFA code).' })
    async loginComplete(
        @AuthInfo('userId') userId: string,
        @AuthInfo('token') token: string,
    ): Promise<LoginResponseDto> {
        return plainToInstance(LoginResponseDto, await this.authService.loginComplete({ userId, token }), {
            excludeExtraneousValues: true,
        });
    }

    @UseGuards(JWTAuthGuard)
    @ApiBearerAuth()
    @Post('logout')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Log out the current user' })
    @ApiResponse({ status: 204, description: 'Successfully logged out.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    async logout(@AuthInfo('userId') userId: string): Promise<void> {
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
    @Throttle({ default: { limit: 3, ttl: 3600000 } }) // 3 requests per hour to prevent abuse
    @Post('password/request')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Request a password reset' })
    @ApiBody({ type: PasswordRemindRequestDto })
    @ApiResponse({ status: 204, description: 'If email exists, password reset instructions sent.' })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    async remindPassword(@Body() { email }: PasswordRemindRequestDto): Promise<void> {
        await this.passwordService.remindPassword({ email });
    }

    @Public()
    @Post('password/reset')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Reset password using a token' })
    @ApiBody({ type: PasswordResetRequestDto })
    @ApiResponse({ status: 200, description: 'Password challenge initiated.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid token, expired token, or validation failed).' })
    async resetPassword(
        @Body() { token }: PasswordResetRequestDto,
        @Req() req: Request,
    ): Promise<ChallengeBaseResponseDto> {
        return plainToInstance(ChallengeBaseResponseDto, await this.authService.resetPassword({ token, req }), {
            excludeExtraneousValues: true,
        });
    }

    @UseGuards(JWTAuthGuard)
    @ApiBearerAuth()
    @Post('password/change')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Change password (requires current password)' })
    @ApiBody({ type: PasswordChangeRequestDto })
    @ApiResponse({ status: 204, description: 'Password successfully changed.' })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 401, description: 'Unauthorized (invalid current password).' })
    async changePassword(
        @AuthInfo('userId') userId: string,
        @Body() { currentPassword, newPassword, confirmPassword }: PasswordChangeRequestDto,
    ): Promise<void> {
        await this.passwordService.changePassword({ userId, currentPassword, newPassword, confirmPassword });
    }
}

import { Body, Controller, ForbiddenException, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JWTAuthGuard } from '@qc/modules/auth';
import { AcceptsAuthChallengeToken, AuthInfo } from '@qc/modules/auth/decorators';
import { AuthChallengeTokenPayload, Challenge } from '@qc/modules/auth/interfaces';
import { ChallengeService, DeviceService, MfaService } from '@qc/modules/auth/services';
import { ApiResourceResponse, JWTService } from '@qc/modules/common';
import {
    ChallengeBaseResponseDto,
    ChallengeChangeMfaRequestDto,
    ChallengeDeviceVerifyRequestDto,
    ChallengeInitMfaRequestDto,
    ChallengeInitMfaResponseDto,
    ChallengeVerifyOtpRequestDto,
} from '@qc/shared/dto';
import { ChallengeReason, ChallengeType, MfaType } from '@qc/shared/enums';
import { plainToInstance } from 'class-transformer';
import { Request } from 'express';
import { ConfigKey } from 'src/core/enums';

@ApiTags('Challenge')
@UseGuards(JWTAuthGuard)
@AcceptsAuthChallengeToken()
@Controller('auth/challenge')
export class ChallengeController {
    constructor(
        private readonly deviceService: DeviceService,
        private readonly mfaService: MfaService,
        private readonly challengeService: ChallengeService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
    ) {}

    @Post('init-mfa')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Set up a initial MFA method' })
    @ApiBody({ type: ChallengeInitMfaRequestDto })
    @ApiResourceResponse(ChallengeInitMfaResponseDto, {
        description: 'MFA method init successfully initiated.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 409, description: 'Conflict (method already exists).' })
    async initMfaMethod(
        @AuthInfo('userId') userId: string,
        @AuthInfo('isChallenge') isChallenge: boolean,
        @AuthInfo('token') token: string,
        @Body() setupDto: ChallengeInitMfaRequestDto,
    ): Promise<ChallengeInitMfaResponseDto> {
        if (!isChallenge) {
            throw new ForbiddenException();
        }
        const result = await this.mfaService.setupMfaMethod({
            userId,
            type: setupDto.type,
            identifier: setupDto.identifier,
            isInitial: true,
        });

        if (!result) {
            throw new ForbiddenException("Cant' setup MFA");
        }

        const authChallengeTokenPayload: AuthChallengeTokenPayload = await this.jwtService.verifyAsync(token);
        delete authChallengeTokenPayload.exp;
        delete authChallengeTokenPayload.iat;
        authChallengeTokenPayload.mfaConfigured = true;
        authChallengeTokenPayload.mfaMethodId = result.id;

        const challenge: Challenge = {
            type: ChallengeType.MFA,
            reason: ChallengeReason.REQUIRED,
            delivery: this.challengeService.getChallengeType(result.type),
        };

        if (result.type === MfaType.SMS) {
            challenge.details = {
                phoneNumber: result.identifier || '',
            };
        }
        return plainToInstance(
            ChallengeInitMfaResponseDto,
            {
                authChallengeToken: await this.jwtService.signAsync(
                    authChallengeTokenPayload,
                    this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
                ),
                ...result,
                challenge,
            },
            {
                excludeExtraneousValues: true,
            },
        );
    }

    @Post('verify-otp')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Verify OTP challenge' })
    @ApiBody({ type: ChallengeVerifyOtpRequestDto })
    @ApiResourceResponse(ChallengeBaseResponseDto, {
        description: 'Challenge successful response.',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized (invalid OTP).' })
    async verifyOtp(
        @AuthInfo('userId') userId: string,
        @AuthInfo('token') token: string,
        @Body() { code }: ChallengeVerifyOtpRequestDto,
        @Req() req: Request,
    ): Promise<ChallengeBaseResponseDto> {
        return plainToInstance(
            ChallengeBaseResponseDto,
            await this.challengeService.verifyOtp({ userId, token, code, req }),
            {
                excludeExtraneousValues: true,
            },
        );
    }

    @Post('resend-otp')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Resend OTP challenge' })
    @ApiResourceResponse(ChallengeBaseResponseDto, {
        description: 'Challenge successful response.',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized (invalid OTP).' })
    async resendOtp(
        @AuthInfo('userId') userId: string,
        @AuthInfo('token') token: string,
        @Req() req: Request,
    ): Promise<ChallengeBaseResponseDto> {
        return plainToInstance(
            ChallengeBaseResponseDto,
            await this.challengeService.resendOtp({ userId, token, req }),
            {
                excludeExtraneousValues: true,
            },
        );
    }

    @Post('verify-device')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Verify a new device' })
    @ApiBody({ type: ChallengeDeviceVerifyRequestDto })
    @ApiResourceResponse(ChallengeBaseResponseDto, {
        description: 'Device successful verified.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid token).' })
    async verifyDevice(
        @AuthInfo('userId') userId: string,
        @AuthInfo('token') token: string,
        @Body() { code }: ChallengeDeviceVerifyRequestDto,
        @Req() req: Request,
    ): Promise<ChallengeBaseResponseDto> {
        return plainToInstance(
            ChallengeBaseResponseDto,
            await this.deviceService.verifyDevice({ code, userId, token, req }),
            {
                excludeExtraneousValues: true,
            },
        );
    }

    @Post('change-mfa')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Change MFA Method in Challenge' })
    @ApiBody({ type: ChallengeChangeMfaRequestDto })
    @ApiResourceResponse(ChallengeBaseResponseDto)
    @ApiResponse({ status: 400, description: 'Bad Request (invalid token or MFA method).' })
    async changeMfa(
        @AuthInfo('userId') userId: string,
        @AuthInfo('token') token: string,
        @Body() { mfaMethodId }: ChallengeChangeMfaRequestDto,
    ): Promise<ChallengeBaseResponseDto> {
        return plainToInstance(
            ChallengeBaseResponseDto,
            await this.challengeService.changeMfaMethod({ userId, mfaMethodId, token }),
            {
                excludeExtraneousValues: true,
            },
        );
    }

    @Post('change-password')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Change MFA Method in Challenge' })
    @ApiBody({ type: ChallengeChangeMfaRequestDto })
    @ApiResourceResponse(ChallengeBaseResponseDto)
    @ApiResponse({ status: 400, description: 'Bad Request (invalid token or MFA method).' })
    async changePassword(
        @AuthInfo('userId') userId: string,
        @AuthInfo('token') token: string,
        @Body() { currentPassword, newPassword }: { currentPassword: string; newPassword: string },
        @Req() req: Request,
    ): Promise<ChallengeBaseResponseDto> {
        return plainToInstance(
            ChallengeBaseResponseDto,
            await this.challengeService.changePassword({ userId, currentPassword, newPassword, token, req }),
            {
                excludeExtraneousValues: true,
            },
        );
    }
}

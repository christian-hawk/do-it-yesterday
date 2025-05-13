import { Body, Controller, ForbiddenException, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JWTAuthGuard } from '@qc/modules/auth';
import { AcceptsAuthChallengeToken, AuthInfo } from '@qc/modules/auth/decorators';
import {
    ChallengeResponseDto,
    ChallengeVerifyMFARequestDto,
    ChallengeDeviceVerifyRequestDto,
    ChallengeInitMFARequestDto,
    MfaSetupResponseDto,
} from '@qc/modules/auth/dto';
import { ChallengeReason, ChallengeType } from '@qc/modules/auth/enums';
import { AuthChallengeTokenPayload } from '@qc/modules/auth/interfaces';
import { DeviceService, MfaService } from '@qc/modules/auth/services';
import { ApiResourceResponse, JWTService } from '@qc/modules/common';
import { plainToInstance } from 'class-transformer';
import { Request } from 'express';

@ApiTags('Challenge')
@UseGuards(JWTAuthGuard)
@AcceptsAuthChallengeToken()
@Controller('auth/challenge')
export class ChallengeController {
    constructor(
        private readonly deviceService: DeviceService,
        private readonly mfaService: MfaService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
    ) {}

    @Post('init-mfa')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Set up a initial MFA method' })
    @ApiBody({ type: ChallengeInitMFARequestDto })
    @ApiResourceResponse(MfaSetupResponseDto, {
        description: 'MFA method init successfully initiated.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 409, description: 'Conflict (method already exists).' })
    async initMfaMethod(
        @AuthInfo('userId') userId: string,
        @AuthInfo('isChallenge') isChallenge: boolean,
        @AuthInfo('token') token: string,
        @Body() setupDto: ChallengeInitMFARequestDto,
    ): Promise<ChallengeResponseDto> {
        if (!isChallenge) {
            throw new ForbiddenException();
        }
        const result = await this.mfaService.setupMfaMethod({
            userId,
            type: setupDto.type,
            identifier: setupDto.identifier,
            isInitial: true,
        });
        const authChallengeTokenPayload: AuthChallengeTokenPayload = await this.jwtService.verifyAsync(token);
        delete authChallengeTokenPayload.exp;
        delete authChallengeTokenPayload.iat;
        authChallengeTokenPayload.mfaConfigured = true;
        authChallengeTokenPayload.mfaMethodId = result.id;

        return plainToInstance(
            ChallengeResponseDto,
            {
                authChallengeToken: await this.jwtService.signAsync(
                    authChallengeTokenPayload,
                    this.configService.get<string>('AUTH_SESSION_TOKEN_EXPIRATION') || '10m',
                ),
                ...result,
                challenge: {
                    type: ChallengeType.MFA,
                    reason: ChallengeReason.REQUIRED,
                    delivery: this.mfaService.getChallengeType(result.type),
                },
            },
            {
                excludeExtraneousValues: true,
            },
        );
    }

    @Post('verify-otp')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Verify OTP challenge' })
    @ApiBody({ type: ChallengeVerifyMFARequestDto })
    @ApiResourceResponse(ChallengeResponseDto, {
        description: 'Challenge successful response.',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized (invalid OTP).' })
    async verifyOTP(
        @AuthInfo('userId') userId: string,
        @AuthInfo('token') token: string,
        @Body() { code }: ChallengeVerifyMFARequestDto,
        @Req() req: Request,
    ): Promise<ChallengeResponseDto> {
        return plainToInstance(ChallengeResponseDto, await this.mfaService.verifyOTP({ userId, token, code, req }), {
            excludeExtraneousValues: true,
        });
    }

    @Post('verify-device')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Verify a new device' })
    @ApiBody({ type: ChallengeDeviceVerifyRequestDto })
    @ApiResponse({ status: 200, description: 'Device verified successfully.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid token).' })
    async verifyDevice(
        @AuthInfo('userId') userId: string,
        @AuthInfo('token') token: string,
        @Body() { code }: ChallengeDeviceVerifyRequestDto,
        @Req() req: Request,
    ): Promise<ChallengeResponseDto> {
        return plainToInstance(
            ChallengeResponseDto,
            await this.deviceService.verifyDevice({ code, userId, token, req }),
            {
                excludeExtraneousValues: true,
            },
        );
    }
}

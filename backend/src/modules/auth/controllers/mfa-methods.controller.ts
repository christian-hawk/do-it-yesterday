import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetCurrentUserId, AuthInfo } from '../decorators';
import { JWTAuthGuard } from '../guards';
import { ApiResourceResponse } from '@qc/modules/common';
import { plainToInstance } from 'class-transformer';

import { MfaSetupRequestDto, MfaSetupResponseDto, MfaVerifyRequestDto } from '@qc/shared/dto';
import { MfaService } from '../services';

@ApiTags('MFA Methods')
@Controller('auth/mfa-methods')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class MfaMethodsController {
    constructor(private readonly mfaService: MfaService) {}

    @Post('')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Add a new MFA method' })
    @ApiBody({ type: MfaSetupRequestDto })
    @ApiResourceResponse(MfaSetupResponseDto, {
        description: 'MFA method setup successfully initiated.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 409, description: 'Conflict (method already exists).' })
    async setupMfaMethod(
        @AuthInfo('userId') userId: string,
        @Body() setupDto: MfaSetupRequestDto,
    ): Promise<MfaSetupResponseDto> {
        const result = await this.mfaService.setupMfaMethod({
            userId,
            type: setupDto.type,
            identifier: setupDto.identifier,
            isInitial: false,
        });
        return plainToInstance(MfaSetupResponseDto, result, {
            excludeExtraneousValues: true,
        });
    }

    @Post(':mfaMethodId/verify')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Verify an MFA method' })
    @ApiBody({ type: MfaVerifyRequestDto })
    @ApiResponse({ status: 200, description: 'MFA method verified successfully.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid code).' })
    @ApiResponse({ status: 403, description: 'Forbidden (too many attempts).' })
    async verifyMfaMethod(
        @Body() verifyDto: MfaVerifyRequestDto,
        @Param('mfaMethodId') mfaMethodId: string,
    ): Promise<{ success: boolean }> {
        const success = await this.mfaService.verifyMfaMethod({
            mfaMethodId,
            code: verifyDto.code,
        });

        return { success };
    }

    @Get('')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all MFA methods for the current user' })
    @ApiResponse({ status: 200, description: 'List of MFA methods.' })
    async getMfaMethods(@GetCurrentUserId() userId: string): Promise<any[]> {
        return this.mfaService.getUserMfaMethods(userId);
    }
}

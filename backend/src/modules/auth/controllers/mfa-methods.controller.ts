import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AcceptsAuthChallengeToken, AuthInfo } from '../decorators';
import { JWTAuthGuard } from '../guards';
import { ApiPaginatedResponse, ApiResourceResponse, PaginatedResult } from '@qc/modules/common';
import { plainToInstance } from 'class-transformer';
import { Request } from 'express';

import {
    MfaSetupRequestDto,
    MfaSetupResponseDto,
    MfaVerifyRequestDto,
    MfaMethodResponseDto,
    MfaDeleteRequestDto,
} from '@qc/shared/dto/backend';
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

    @Get('')
    @HttpCode(HttpStatus.OK)
    @AcceptsAuthChallengeToken()
    @ApiOperation({ summary: 'Get all MFA methods for the current user' })
    @ApiResponse({ status: 200, description: 'List of MFA methods.' })
    @ApiPaginatedResponse(MfaMethodResponseDto)
    async getMfaMethods(@AuthInfo('userId') userId: string): Promise<PaginatedResult<MfaMethodResponseDto>> {
        const data = await this.mfaService.getUserMfaMethods(userId);
        return {
            ...data,
            items: data.items.map((mfaMethod) =>
                plainToInstance(MfaMethodResponseDto, mfaMethod, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Post(':mfaMethodId/request-otp')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Request OTP' })
    @ApiBody({ type: MfaVerifyRequestDto })
    @ApiResponse({ status: 200, description: 'MFA method verified successfully.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid code).' })
    @ApiResponse({ status: 403, description: 'Forbidden (too many attempts).' })
    async requestMfaMethodOTP(@Param('mfaMethodId') mfaMethodId: string): Promise<void> {
        await this.mfaService.generateAndSendOtp(mfaMethodId);
    }

    @Post(':mfaMethodId/verify-otp')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Verify an MFA method' })
    @ApiBody({ type: MfaVerifyRequestDto })
    @ApiResponse({ status: 200, description: 'MFA method verified successfully.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid code).' })
    @ApiResponse({ status: 403, description: 'Forbidden (too many attempts).' })
    async verifyMfaMethod(
        @Body() verifyDto: MfaVerifyRequestDto,
        @Param('mfaMethodId') mfaMethodId: string,
        @Req() req: Request,
    ): Promise<{ success: boolean }> {
        const success = await this.mfaService.verifyMfaMethod({
            mfaMethodId,
            code: verifyDto.code,
            req,
        });

        return { success };
    }

    @Post(':mfaMethodId/set-default')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Set an MFA method as default' })
    @ApiBody({ type: MfaVerifyRequestDto })
    @ApiResponse({ status: 200, description: 'MFA method set as default successfully.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid code or method not active).' })
    @ApiResponse({ status: 403, description: 'Forbidden (too many attempts).' })
    @ApiResponse({ status: 404, description: 'Not Found (MFA method not found).' })
    async setDefaultMfaMethod(
        @AuthInfo('userId') userId: string,
        @Body() verifyDto: MfaVerifyRequestDto,
        @Param('mfaMethodId') mfaMethodId: string,
        @Req() req: Request,
    ): Promise<{ success: boolean }> {
        const success = await this.mfaService.setDefaultMfaMethod({
            userId,
            mfaMethodId,
            code: verifyDto.code,
            req,
        });

        return { success };
    }

    @Delete(':mfaMethodId')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Delete an MFA method' })
    @ApiBody({ type: MfaDeleteRequestDto })
    @ApiResponse({ status: 200, description: 'MFA method deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid code).' })
    @ApiResponse({ status: 403, description: 'Forbidden (cannot delete default method or too many attempts).' })
    @ApiResponse({ status: 404, description: 'Not Found (MFA method not found).' })
    async deleteMfaMethod(
        @AuthInfo('userId') userId: string,
        @Param('mfaMethodId') mfaMethodId: string,
        @Body() body: MfaDeleteRequestDto,
        @Req() req: Request,
    ): Promise<{ success: boolean }> {
        const success = await this.mfaService.deleteMfaMethod({
            userId,
            mfaMethodId,
            verificationMethodId: body.mfaMethodId,
            code: body.code,
            req,
        });

        return { success };
    }
}

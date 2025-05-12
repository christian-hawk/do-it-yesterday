import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetCurrentUserId } from '../decorators';
import { JwtAuthGuard } from '../guards';
import { CheckAbilities } from '@qc/modules/casl';
import { CaslAction } from '@qc/modules/casl/enums';
import { ApiResourceResponse } from '@qc/modules/common';
import { UserRole } from '@qc/modules/users';
import { plainToInstance } from 'class-transformer';
import { RestrictRoles } from '../decorators';
import { MfaSetupRequestDto, MfaSetupResponseDto, MfaVerifyRequestDto } from '../dto';
import { MfaSubjects } from '../enums';
import { MfaService } from '../services/mfa.service';

@ApiTags('MFA')
@Controller('auth/mfa')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class MfaController {
    constructor(private readonly mfaService: MfaService) {}

    @Post('setup')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Set up a new MFA method' })
    @ApiBody({ type: MfaSetupRequestDto })
    @ApiResourceResponse(MfaSetupResponseDto, {
        description: 'MFA method setup successfully initiated.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 409, description: 'Conflict (method already exists).' })
    async setupMfaMethod(
        @GetCurrentUserId() userId: string,
        @Body() setupDto: MfaSetupRequestDto,
    ): Promise<MfaSetupResponseDto> {
        const result = await this.mfaService.setupMfaMethod({
            userId,
            type: setupDto.type,
            identifier: setupDto.identifier,
        });

        return plainToInstance(MfaSetupResponseDto, result, {
            excludeExtraneousValues: true,
        });
    }

    @Post('verify')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Verify an MFA method' })
    @ApiBody({ type: MfaVerifyRequestDto })
    @ApiResponse({ status: 200, description: 'MFA method verified successfully.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid code).' })
    @ApiResponse({ status: 403, description: 'Forbidden (too many attempts).' })
    async verifyMfaMethod(
        @GetCurrentUserId() userId: string,
        @Body() verifyDto: MfaVerifyRequestDto,
    ): Promise<{ success: boolean }> {
        const success = await this.mfaService.verifyMfaMethod({
            mfaMethodId: verifyDto.mfaMethodId,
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

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Remove an MFA method' })
    @ApiResponse({ status: 204, description: 'MFA method removed successfully.' })
    @ApiResponse({ status: 404, description: 'Not Found.' })
    async removeMfaMethod(@GetCurrentUserId() userId: string, @Param('id') methodId: string): Promise<void> {
        // In a real implementation, this would first check if the user has at least one other active MFA method
        // before allowing removal, if MFA is mandatory
        await this.mfaService.resetUserMfa({ userId, reason: 'User removed method' });
    }

    @Post('admin/reset/:userId')
    @RestrictRoles(UserRole.ADMIN)
    @CheckAbilities({ action: CaslAction.Manage, subject: MfaSubjects.MFA_RESET })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Reset MFA for a user (Admin only)' })
    @ApiResponse({ status: 204, description: 'MFA reset successfully.' })
    @ApiResponse({ status: 404, description: 'User not found.' })
    @ApiResponse({ status: 403, description: 'Forbidden (insufficient privileges).' })
    async resetUserMfa(@Param('userId') userId: string, @Body() { reason }: { reason: string }): Promise<void> {
        await this.mfaService.resetUserMfa({ userId, reason });
    }
}

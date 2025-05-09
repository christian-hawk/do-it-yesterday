import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetCurrentUserId, JwtAuthGuard, Public } from '@qc/modules/auth';
import { ApiPaginatedResponse } from '@qc/modules/common';
import { DeviceService } from '../services/device.service';
import { DeviceResponseDto, DeviceVerifyRequestDto } from '../dto';
import { CheckAbilities } from '@qc/modules/casl/decorators';
import { CaslAction } from '@qc/modules/casl/enums';
import { DeviceSubjects } from '../enums';

@ApiTags('Devices')
@Controller('auth/devices')
export class DeviceController {
    constructor(private readonly deviceService: DeviceService) {}

    @Public()
    @Post('verify')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Verify a new device' })
    @ApiBody({ type: DeviceVerifyRequestDto })
    @ApiResponse({ status: 200, description: 'Device verified successfully.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid token).' })
    async verifyDevice(@Body() { token }: DeviceVerifyRequestDto): Promise<{ success: boolean }> {
        const success = await this.deviceService.verifyDevice({ token });
        return { success };
    }

    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    @Get('')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all devices for the current user' })
    @CheckAbilities({ action: CaslAction.Read, subject: DeviceSubjects.DEVICE_LIST })
    @ApiPaginatedResponse(DeviceResponseDto)
    async getUserDevices(
        @GetCurrentUserId() userId: string,
        @Query('page') page = 1,
        @Query('limit') limit = 10,
    ): Promise<{
        items: any[];
        meta: {
            totalCount: number;
            totalPages: number;
            currentPage: number;
            limit: number;
        };
    }> {
        return this.deviceService.getUserDevices(userId, page, limit);
    }

    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    @Delete(':deviceId')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Remove a device' })
    @CheckAbilities({ action: CaslAction.Delete, subject: DeviceSubjects.DEVICE_DETAILS })
    @ApiResponse({ status: 204, description: 'Device removed successfully.' })
    @ApiResponse({ status: 404, description: 'Device not found.' })
    async removeDevice(@GetCurrentUserId() userId: string, @Param('deviceId') deviceId: string): Promise<void> {
        await this.deviceService.removeDevice(userId, deviceId);
    }
}

import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetCurrentUserId, JWTAuthGuard } from '@qc/modules/auth';
import { AcceptsAuthChallengeToken, AuthInfo } from '@qc/modules/auth/decorators';
import { ApiPaginatedResponse } from '@qc/modules/common';
import { Request } from 'express';
import { DeviceService } from '../services/device.service';
import { DeviceResponseDto, ChallengeDeviceVerifyRequestDto } from '../dto';
import { CheckAbilities } from '@qc/modules/casl/decorators';
import { CaslAction } from '@qc/modules/casl/enums';
import { DeviceSubjects } from '../enums';

@ApiTags('Devices')
@Controller('auth/devices')
export class DeviceController {
    constructor(private readonly deviceService: DeviceService) {}

    @UseGuards(JWTAuthGuard)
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

    @UseGuards(JWTAuthGuard)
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

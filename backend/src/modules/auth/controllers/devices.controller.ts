import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '../guards';
import { ApiPaginatedResponse, PaginatedResult } from '@qc/modules/common';
import { DeviceService } from '../services/device.service';
import { DeviceResponseDto, UserResponseDto } from '@qc/shared/dto';
import { CheckAbilities } from '@qc/modules/casl/decorators';
import { CaslAction } from '@qc/modules/casl/enums';
import { DeviceSubjects } from '../enums';
import { AuthInfo } from '../decorators';
import { UserAgentRepository } from '../repositories';

@ApiTags('Devices')
@Controller('auth/devices')
export class DevicesController {
    constructor(
        private readonly deviceService: DeviceService,
        private readonly userAgentRepository: UserAgentRepository,
    ) {}

    @UseGuards(JWTAuthGuard)
    @ApiBearerAuth()
    @Get('')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all devices for the current user' })
    @CheckAbilities({ action: CaslAction.Read, subject: DeviceSubjects.DEVICE_LIST })
    @ApiPaginatedResponse(DeviceResponseDto)
    async getUserDevices(
        @AuthInfo('userId') userId: string,
        @Query('page') page = 1,
        @Query('limit') limit = 10,
    ): Promise<PaginatedResult<DeviceResponseDto>> {
        const data = await this.deviceService.getUserDevices(userId, page, limit);
        return {
            ...data,
            items: data.items.map((user) => plainToInstance(DeviceResponseDto, user)),
        };
    }

    @UseGuards(JWTAuthGuard)
    @ApiBearerAuth()
    @Delete(':deviceId')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Remove a device' })
    @CheckAbilities({ action: CaslAction.Delete, subject: DeviceSubjects.DEVICE_DETAILS })
    @ApiResponse({ status: 204, description: 'Device removed successfully.' })
    @ApiResponse({ status: 404, description: 'Device not found.' })
    async removeDevice(@AuthInfo('userId') userId: string, @Param('deviceId') deviceId: string): Promise<void> {
        await this.deviceService.removeDevice(userId, deviceId);
    }
}

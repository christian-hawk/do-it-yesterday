import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SystemMetricsService, SystemHealth, ActivityData } from './system-metrics.service';
import { JWTAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CaslAbilityGuard } from '../casl/guards';
import { CheckAbilities } from '../casl/decorators';
import { CaslAction } from '../casl/enums';
import { RbacSubjects } from '../rbac/permissions/rbac-permissions';

@ApiTags('System Metrics')
@Controller('system')
@UseGuards(JWTAuthGuard, CaslAbilityGuard)
@ApiBearerAuth()
export class SystemMetricsController {
    constructor(private readonly systemMetricsService: SystemMetricsService) {}

    @Get('health')
    @ApiOperation({ summary: 'Get detailed system health metrics' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SYSTEM_CONFIG })
    async getHealth(): Promise<SystemHealth> {
        return this.systemMetricsService.getSystemHealth();
    }

    @Get('activity')
    @ApiOperation({ summary: 'Get system activity data for the last 7 days' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SYSTEM_CONFIG })
    async getActivity(): Promise<ActivityData> {
        return this.systemMetricsService.getSystemActivity();
    }

    @Get('resources')
    @ApiOperation({ summary: 'Get resource distribution data' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SYSTEM_CONFIG })
    async getResources() {
        return this.systemMetricsService.getResourceDistribution();
    }
}

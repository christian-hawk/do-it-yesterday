import { Controller, Get, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JWTAuthGuard } from '@qc/modules/auth';
import { JobLogsService, JobLogs } from './job-logs.service';

@ApiTags('Job Logs')
@Controller('job-logs')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class JobLogsController {
    constructor(private readonly jobLogsService: JobLogsService) {}

    @Get(':mlJobId')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get comprehensive logs for a job (Step Functions + Lambda CloudWatch)' })
    @ApiParam({ name: 'mlJobId', description: 'ML Job ID', type: 'string' })
    @ApiQuery({ name: 'entityType', enum: ['CIR', 'MPD'], required: true, description: 'Entity type' })
    @ApiResponse({
        status: 200,
        description: 'Job logs retrieved successfully',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 404, description: 'Job not found' })
    async getJobLogs(
        @Param('mlJobId') mlJobId: string,
        @Query('entityType') entityType: 'CIR' | 'MPD',
    ): Promise<JobLogs> {
        return await this.jobLogsService.getJobLogs(mlJobId, entityType);
    }
}

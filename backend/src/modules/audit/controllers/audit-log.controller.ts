import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { AuditLogRepository } from '../repositories/audit-log.repository';
import { AuditLogEntity } from '../entities/audit-log.entity';

@ApiTags('Audit Logs')
@Controller('audit-logs')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class AuditLogController {
    constructor(private readonly auditLogRepository: AuditLogRepository) {}

    @Get('by-subject')
    @ApiOperation({ summary: 'Get audit logs by subject type and ID' })
    @ApiQuery({ name: 'subjectType', required: true, description: 'Type of subject (e.g., yearly_test_record)' })
    @ApiQuery({ name: 'subjectId', required: true, description: 'ID of the subject' })
    @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Maximum number of results (default: 50)' })
    @ApiQuery({ name: 'offset', required: false, type: Number, description: 'Number of results to skip (default: 0)' })
    @ApiResponse({ status: 200, description: 'Audit logs retrieved successfully', type: [AuditLogEntity] })
    async getAuditLogsBySubject(
        @Query('subjectType') subjectType: string,
        @Query('subjectId') subjectId: string,
        @Query('limit') limit?: number,
        @Query('offset') offset?: number,
    ): Promise<AuditLogEntity[]> {
        return this.auditLogRepository.findBySubject(
            subjectType,
            subjectId,
            limit ? Number(limit) : 50,
            offset ? Number(offset) : 0,
        );
    }
}











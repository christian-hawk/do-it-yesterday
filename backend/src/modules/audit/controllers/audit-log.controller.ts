import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { AuditLogRepository } from '../repositories/audit-log.repository';
import { AuditLogEntity } from '../entities/audit-log.entity';

interface PaginatedResponse<T> {
    data: T[];
    meta: {
        totalCount: number;
        limit: number;
        offset: number;
    };
}

function maskIpAddress(ip: string | null): string | null {
    if (!ip) return null;
    const parts = ip.split('.');
    if (parts.length === 4) {
        return `${parts[0]}.${parts[1]}.x.x`;
    }
    return 'x.x.x.x';
}

function sanitizeDetails(details: Record<string, any> | null): Record<string, any> | null {
    if (!details) return null;
    const sanitized = { ...details };
    delete sanitized.email;
    delete sanitized.ipAddress;
    delete sanitized.userAgent;
    delete sanitized.phone;
    return sanitized;
}

function sanitizeAuditLog(log: AuditLogEntity): any {
    return {
        id: log.id,
        createdAt: log.createdAt,
        actorUserId: log.actorUserId,
        actorUser: log.actorUser
            ? {
                id: log.actorUser.id,
                email: log.actorUser.email,
                firstName: log.actorUser.firstName,
                lastName: log.actorUser.lastName,
                role: log.actorUser.role,
                status: log.actorUser.status,
            }
            : null,
        actorType: log.actorType,
        subjectType: log.subjectType,
        subjectId: log.subjectId,
        action: log.action,
        outcome: log.outcome,
        ipAddress: maskIpAddress(log.ipAddress),
        requestId: log.requestId,
        correlationId: log.correlationId,
        details: sanitizeDetails(log.details),
        userAgent: log.userAgent
            ? {
                id: log.userAgent.id,
                parsedUserAgent: log.userAgent.parsedUserAgent,
                browser: log.userAgent.browser,
                os: log.userAgent.os,
                deviceType: log.userAgent.deviceType,
            }
            : null,
    };
}

@ApiTags('Audit Logs')
@Controller('audit-logs')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class AuditLogController {
    constructor(private readonly auditLogRepository: AuditLogRepository) { }

    @Get()
    @ApiOperation({ summary: 'Get all audit logs with pagination' })
    @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Maximum number of results (default: 100)' })
    @ApiQuery({ name: 'offset', required: false, type: Number, description: 'Number of results to skip (default: 0)' })
    @ApiResponse({ status: 200, description: 'Audit logs retrieved successfully' })
    async getAllAuditLogs(
        @Query('limit') limit?: number,
        @Query('offset') offset?: number,
    ): Promise<PaginatedResponse<any>> {
        const actualLimit = limit ? Number(limit) : 100;
        const actualOffset = offset ? Number(offset) : 0;

        const [data, totalCount] = await this.auditLogRepository.findAllPaginated(actualLimit, actualOffset);

        return {
            data: data.map(sanitizeAuditLog),
            meta: {
                totalCount,
                limit: actualLimit,
                offset: actualOffset,
            },
        };
    }

    @Get('by-subject')
    @ApiOperation({ summary: 'Get audit logs by subject type and ID' })
    @ApiQuery({ name: 'subjectType', required: true, description: 'Type of subject (e.g., yearly_test_record)' })
    @ApiQuery({ name: 'subjectId', required: true, description: 'ID of the subject' })
    @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Maximum number of results (default: 50)' })
    @ApiQuery({ name: 'offset', required: false, type: Number, description: 'Number of results to skip (default: 0)' })
    @ApiResponse({ status: 200, description: 'Audit logs retrieved successfully' })
    async getAuditLogsBySubject(
        @Query('subjectType') subjectType: string,
        @Query('subjectId') subjectId: string,
        @Query('limit') limit?: number,
        @Query('offset') offset?: number,
    ): Promise<PaginatedResponse<any>> {
        const actualLimit = limit ? Number(limit) : 50;
        const actualOffset = offset ? Number(offset) : 0;

        const [data, totalCount] = await this.auditLogRepository.findBySubject(
            subjectType,
            subjectId,
            actualLimit,
            actualOffset,
        );

        return {
            data: data.map(sanitizeAuditLog),
            meta: {
                totalCount,
                limit: actualLimit,
                offset: actualOffset,
            },
        };
    }
}

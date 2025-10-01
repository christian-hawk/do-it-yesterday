import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap, catchError } from 'rxjs';
import { Request } from 'express';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { v4 as uuid } from 'uuid';
import { UserBasicInfo } from '@qc/modules/users';
import { AUDITED_METADATA_KEY, AuditedOptions } from '../decorators/audited.decorator';
import { AdminActionEvent } from '../events';
import { AuditOutcome, AuditAction } from '../enums';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
    private readonly logger = new Logger(AuditInterceptor.name);

    // Define sensitive keys as a class property for easy management.
    private readonly sensitiveKeys: string[] = [
        'password',
        'token',
        'secret',
        'key',
        'authorization',
        'apikey',
        'api_key',
        'access_token',
        'refresh_token',
        'session_id',
        'sessionid',
        'credential', // It's good practice to add other common sensitive terms
    ];

    // Pre-compile the regex for performance.
    private readonly sensitiveKeysRegex: RegExp;

    constructor(
        private readonly reflector: Reflector,
        private readonly eventEmitter: EventEmitter2,
    ) {
        // The regex is created only once when the interceptor is instantiated.
        // The 'i' flag makes the match case-insensitive.
        this.sensitiveKeysRegex = new RegExp(this.sensitiveKeys.join('|'), 'i');
    }

    // ... (intercept, extractSubjectId, extractTicketId, etc. methods remain the same)
    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
        const auditOptions = this.reflector.get<AuditedOptions>(AUDITED_METADATA_KEY, context.getHandler());

        if (!auditOptions) {
            return next.handle();
        }

        const request = context.switchToHttp().getRequest<Request & { user?: UserBasicInfo }>();
        const response = context.switchToHttp().getResponse();

        // Extract audit context
        const adminUserId = request.user?.id;
        if (!adminUserId) {
            this.logger.warn('Audited action attempted without authenticated user', {
                action: auditOptions.action,
                path: request.path,
            });
            return next.handle();
        }

        const subjectId = this.extractSubjectId(request, auditOptions);
        const ticketId = this.extractTicketId(request, auditOptions);
        const ipAddress = request.ip || null;
        const userAgent = request.headers['user-agent'] || 'Unknown';

        const baseAuditData = {
            adminUserId,
            action: auditOptions.action,
            subjectType: auditOptions.subjectType,
            subjectId,
            ipAddress,
            userAgent,
            ticketId,
        };

        return next.handle().pipe(
            tap((responseData) => {
                // Success case
                const details: Record<string, any> = {};

                if (auditOptions.includeRequestBody && request.body) {
                    details.requestBody = this.sanitizeData(request.body);
                }

                if (auditOptions.includeResponseBody && responseData) {
                    details.responseBody = this.sanitizeData(responseData);
                }

                this.emitAuditEvent({
                    ...baseAuditData,
                    outcome: AuditOutcome.SUCCESS,
                    details: Object.keys(details).length > 0 ? details : undefined,
                });
            }),
            catchError((error) => {
                // Error case
                const details: Record<string, any> = {
                    error: error.message,
                    statusCode: error.status || 500,
                };

                if (auditOptions.includeRequestBody && request.body) {
                    details.requestBody = this.sanitizeData(request.body);
                }

                this.emitAuditEvent({
                    ...baseAuditData,
                    outcome: AuditOutcome.ERROR,
                    details,
                });

                throw error;
            }),
        );
    }

    private extractSubjectId(request: Request, options: AuditedOptions): string {
        // Try to get subject ID from URL parameters
        if (options.subjectIdParam && request.params[options.subjectIdParam]) {
            return request.params[options.subjectIdParam];
        }

        // Try to get subject ID from request body
        if (options.subjectIdProperty && request.body) {
            const subjectId = this.getNestedProperty(request.body, options.subjectIdProperty);
            if (subjectId) {
                return String(subjectId);
            }
        }

        this.logger.warn(
            `Could not extract subjectId for action "${options.action}". Falling back to a generated UUID. Check @Audited decorator configuration.`,
            {
                subjectIdParam: options.subjectIdParam,
                subjectIdProperty: options.subjectIdProperty,
            },
        );

        // Fallback to a universally unique identifier
        return `${options.subjectType}_${uuid()}`;
    }

    private extractTicketId(request: Request, options: AuditedOptions): string | undefined {
        if (!options.ticketIdParam) {
            return undefined;
        }

        return (
            request.params[options.ticketIdParam] ||
            request.body?.[options.ticketIdParam] ||
            (request.query?.[options.ticketIdParam] as string)
        );
    }

    private getNestedProperty(obj: any, path: string): any {
        return path.split('.').reduce((current, key) => current?.[key], obj);
    }
    
    /**
     * OPTIMIZED: Recursively sanitizes an object by redacting sensitive fields.
     */
    private sanitizeData(data: any): any {
        if (data === null || typeof data !== 'object') {
            return data;
        }

        if (Array.isArray(data)) {
            return data.map((item) => this.sanitizeData(item));
        }

        // Ensure we only process plain objects, returning other types (like Date) as-is.
        if (data.constructor !== Object) {
            return data;
        }

        const sanitized: Record<string, any> = {};
        for (const key in data) {
            // Use hasOwnProperty to avoid iterating over prototype properties.
            if (Object.prototype.hasOwnProperty.call(data, key)) {
                // Use the pre-compiled regex for a fast, case-insensitive test.
                if (this.sensitiveKeysRegex.test(key)) {
                    sanitized[key] = '[REDACTED]';
                } else {
                    // Continue recursion for nested objects.
                    sanitized[key] = this.sanitizeData(data[key]);
                }
            }
        }

        return sanitized;
    }
    
    private emitAuditEvent(eventData: {
        adminUserId: string;
        action: AuditAction;
        subjectType: string;
        subjectId: string;
        outcome: AuditOutcome;
        ipAddress: string | null;
        userAgent: string;
        ticketId?: string;
        details?: Record<string, any>;
    }): void {
        try {
            const event = new AdminActionEvent(
                eventData.adminUserId,
                eventData.action,
                eventData.subjectType,
                eventData.subjectId,
                eventData.outcome,
                eventData.details,
                eventData.ipAddress || undefined,
                eventData.userAgent,
                eventData.ticketId,
            );

            this.eventEmitter.emit('admin.action', event);
        } catch (error) {
            this.logger.error('Failed to emit audit event', {
                error: error.message,
                eventData,
            });
        }
    }
}

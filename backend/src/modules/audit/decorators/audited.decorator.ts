import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuditAction } from '../enums';

export const AUDITED_METADATA_KEY = 'audited';

export interface AuditedOptions {
    action: AuditAction;
    subjectType: string;
    subjectIdParam?: string; // Parameter name to extract subject ID from
    subjectIdProperty?: string; // Property path to extract subject ID from request body
    includeRequestBody?: boolean;
    includeResponseBody?: boolean;
    ticketIdParam?: string; // Parameter name for ticket ID (for compliance)
}

/**
 * Decorator to mark controller methods for automatic audit logging.
 *
 * @param options - Configuration for audit logging
 *
 * @example
 * ```typescript
 * @Controller('admin/users')
 * export class AdminUsersController {
 *   constructor(private readonly adminUsersService: AdminUsersService) {}
 *
 *   @Audited({
 *     action: AuditAction.ADMIN_USER_UPDATED,
 *     subjectType: 'user',
 *     subjectIdParam: 'id',
 *     includeRequestBody: true
 *   })
 *   @Put(':id')
 *   async updateUser(@Param('id') userId: string, @Body() updateData: UpdateUserDto) {
 *     return this.adminUsersService.updateUser(userId, updateData);
 *   }
 * }
 * ```
 */
export const Audited = (options: AuditedOptions) => SetMetadata(AUDITED_METADATA_KEY, options);

/**
 * Parameter decorator to inject the current user ID for audit logging.
 * This should be used in conjunction with @Audited decorator.
 */
export const AuditUser = createParamDecorator((data: unknown, ctx: ExecutionContext): string | null => {
    const request = ctx.switchToHttp().getRequest();
    return request.user?.id || null;
});

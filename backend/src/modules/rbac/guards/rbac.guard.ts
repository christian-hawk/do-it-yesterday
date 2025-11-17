import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RbacService } from '../services/rbac.service';
import { UserRole } from '@qc/shared/enums';
import { UserBasicInfo } from '@qc/modules/users';
import { IS_PUBLIC_KEY } from '@qc/modules/auth';

export const RBAC_ROLES_KEY = 'rbac_roles';
export const RBAC_OPERATION_KEY = 'rbac_operation';

/**
 * Decorator to require specific roles
 * @param roles Array of roles that can access the resource
 */
export const RequireRoles = (...roles: UserRole[]) => {
    return (target: any, propertyName: string, descriptor: PropertyDescriptor) => {
        Reflect.defineMetadata(RBAC_ROLES_KEY, roles, descriptor.value);
    };
};

/**
 * Decorator to require specific operation permissions
 * @param operation The operation being performed (create, read, update, delete)
 * @param resource The resource type being accessed
 */
export const RequireOperation = (operation: 'create' | 'read' | 'update' | 'delete', resource: string) => {
    return (target: any, propertyName: string, descriptor: PropertyDescriptor) => {
        Reflect.defineMetadata(RBAC_OPERATION_KEY, { operation, resource }, descriptor.value);
    };
};

@Injectable()
export class RbacGuard implements CanActivate {
    constructor(
        private reflector: Reflector,
        private rbacService: RbacService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
            context.getHandler(),
            context.getClass(),
          ]);
          if (isPublic) {
            return true; // bypass guard completely
          }
        const request = context.switchToHttp().getRequest();
        const user: UserBasicInfo = request.user;

        if (!user) {
            throw new ForbiddenException('User not authenticated');
        }

        // Check role requirements
        const requiredRoles = this.reflector.get<UserRole[]>(RBAC_ROLES_KEY, context.getHandler());
        if (requiredRoles && requiredRoles.length > 0) {
            const hasRequiredRole = await this.checkUserRoles(user.id, requiredRoles);
            if (!hasRequiredRole) {
                throw new ForbiddenException(`Access denied. Required roles: ${requiredRoles.join(', ')}`);
            }
        }

        // Check operation permissions
        const operationRequirement = this.reflector.get<{ operation: string; resource: string }>(
            RBAC_OPERATION_KEY,
            context.getHandler(),
        );
        if (operationRequirement) {
            const canPerformOperation = await this.rbacService.canPerformOperation(
                user.id,
                operationRequirement.operation as 'create' | 'read' | 'update' | 'delete',
                operationRequirement.resource,
            );
            if (!canPerformOperation) {
                throw new ForbiddenException(
                    `Access denied. Cannot perform ${operationRequirement.operation} on ${operationRequirement.resource}`,
                );
            }
        }

        return true;
    }

    private async checkUserRoles(userId: string, requiredRoles: UserRole[]): Promise<boolean> {
        return this.rbacService.userHasAnyRole(userId, requiredRoles);
    }
}

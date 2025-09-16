import { Controller, Get, Post, Body, Param, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { AuthInfo } from '@qc/modules/auth/decorators';
import { RbacService } from '../services/rbac.service';
import { RbacGuard, RequireRoles } from '../guards/rbac.guard';
import { UserRole } from '@qc/shared/enums';
import { UserEntity } from '@qc/modules/users/entities';

@ApiTags('RBAC')
@ApiBearerAuth()
@Controller('rbac')
@UseGuards(JWTAuthGuard, RbacGuard)
export class RbacController {
    constructor(private readonly rbacService: RbacService) {}

    // =================== ROLE MANAGEMENT ===================

    @Get('roles')
    @RequireRoles(UserRole.SYSTEM_ADMIN)
    @ApiOperation({ summary: 'Get all available roles' })
    @ApiResponse({ status: HttpStatus.OK, description: 'List of all roles' })
    async getAllRoles(): Promise<Array<{ role: UserRole; description: string; hierarchy: number }>> {
        return this.rbacService.getAllRoles();
    }

    // =================== USER ROLE OPERATIONS ===================

    @Post('users/:userId/roles')
    @RequireRoles(UserRole.SYSTEM_ADMIN)
    @ApiOperation({ summary: 'Assign role to user' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Role assigned successfully' })
    async assignRoleToUser(@Param('userId') userId: string, @Body('role') role: UserRole): Promise<UserEntity> {
        return this.rbacService.assignRoleToUser(userId, role);
    }

    @Get('users/:userId/roles')
    @RequireRoles(UserRole.SYSTEM_ADMIN, UserRole.QC_OFFICER)
    @ApiOperation({ summary: 'Get user role' })
    @ApiResponse({ status: HttpStatus.OK, description: 'User role information' })
    async getUserRole(@Param('userId') userId: string): Promise<{ role: UserRole | null }> {
        const role = await this.rbacService.getUserRole(userId);
        return { role };
    }

    @Get('users/role/:role')
    @RequireRoles(UserRole.SYSTEM_ADMIN, UserRole.QC_OFFICER)
    @ApiOperation({ summary: 'Get users with specific role' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Users with the specified role' })
    async getUsersByRole(@Param('role') role: UserRole): Promise<UserEntity[]> {
        return this.rbacService.getUsersByRole(role);
    }

    // =================== PERMISSION CHECKS ===================

    @Get('users/:userId/permissions/summary')
    @RequireRoles(UserRole.SYSTEM_ADMIN, UserRole.QC_OFFICER)
    @ApiOperation({ summary: 'Get user permission summary' })
    @ApiResponse({ status: HttpStatus.OK, description: 'User permission summary' })
    async getUserPermissionSummary(@Param('userId') userId: string): Promise<{
        role: UserRole | null;
        dataAccessLevel: 'FULL' | 'LIMITED' | 'READ_ONLY' | 'NONE';
        isSystemAdmin: boolean;
        hasAdminPrivileges: boolean;
        canManageUsers: boolean;
    }> {
        const [role, dataAccessLevel, isSystemAdmin, hasAdminPrivileges, canManageUsers] = await Promise.all([
            this.rbacService.getUserRole(userId),
            this.rbacService.getUserDataAccessLevel(userId),
            this.rbacService.isSystemAdmin(userId),
            this.rbacService.hasAdminPrivileges(userId),
            this.rbacService.canManageUsers(userId),
        ]);

        return {
            role,
            dataAccessLevel,
            isSystemAdmin,
            hasAdminPrivileges,
            canManageUsers,
        };
    }

    @Get('my-permissions')
    @ApiOperation({ summary: 'Get current user permissions' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Current user permission summary' })
    async getMyPermissions(@AuthInfo('userId') userId: string): Promise<{
        role: UserRole | null;
        dataAccessLevel: 'FULL' | 'LIMITED' | 'READ_ONLY' | 'NONE';
        isSystemAdmin: boolean;
        hasAdminPrivileges: boolean;
        canManageUsers: boolean;
    }> {
        const [role, dataAccessLevel, isSystemAdmin, hasAdminPrivileges, canManageUsers] = await Promise.all([
            this.rbacService.getUserRole(userId),
            this.rbacService.getUserDataAccessLevel(userId),
            this.rbacService.isSystemAdmin(userId),
            this.rbacService.hasAdminPrivileges(userId),
            this.rbacService.canManageUsers(userId),
        ]);

        return {
            role,
            dataAccessLevel,
            isSystemAdmin,
            hasAdminPrivileges,
            canManageUsers,
        };
    }

    @Get('users/:userId/can-perform/:operation/:resource')
    @RequireRoles(UserRole.SYSTEM_ADMIN, UserRole.QC_OFFICER)
    @ApiOperation({ summary: 'Check if user can perform operation on resource' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Permission check result' })
    async canPerformOperation(
        @Param('userId') userId: string,
        @Param('operation') operation: 'create' | 'read' | 'update' | 'delete',
        @Param('resource') resource: string,
    ): Promise<{ canPerform: boolean }> {
        const canPerform = await this.rbacService.canPerformOperation(userId, operation, resource);
        return { canPerform };
    }
}

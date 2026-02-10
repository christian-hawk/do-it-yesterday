import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from '@qc/modules/users/entities';
import { UserRole, UserStatus } from '@qc/shared/enums';
import {
    ROLE_HIERARCHY,
    ROLE_DESCRIPTIONS,
    isValidRole,
    getRoleHierarchy,
    hasHigherAuthority,
} from '../constants/roles.constants';

@Injectable()
export class RbacService {
    constructor(
        @InjectRepository(UserEntity)
        private readonly userRepository: Repository<UserEntity>,
    ) {}

    // =================== ROLE MANAGEMENT ===================

    /**
     * Get all available roles
     */
    getAllRoles(): Array<{ role: UserRole; description: string; hierarchy: number }> {
        return Object.values(UserRole).map((role: UserRole) => ({
            role,
            description: ROLE_DESCRIPTIONS[role as keyof typeof ROLE_DESCRIPTIONS],
            hierarchy: ROLE_HIERARCHY[role as keyof typeof ROLE_HIERARCHY],
        }));
    }

    /**
     * Check if role is valid
     */
    isValidRole(role: string): role is UserRole {
        return isValidRole(role);
    }

    /**
     * Get role hierarchy level
     */
    getRoleHierarchy(role: UserRole): number {
        return getRoleHierarchy(role);
    }

    /**
     * Check if role A has higher authority than role B
     */
    hasHigherAuthority(roleA: UserRole, roleB: UserRole): boolean {
        return hasHigherAuthority(roleA, roleB);
    }

    // =================== USER ROLE OPERATIONS ===================

    /**
     * Assign role to user
     */
    async assignRoleToUser(userId: string, role: UserRole): Promise<UserEntity> {
        if (!this.isValidRole(role)) {
            throw new BadRequestException(`Invalid role: ${role}`);
        }

        const user = await this.userRepository.findOne({ where: { id: userId } });
        if (!user) {
            throw new NotFoundException(`User with ID ${userId} not found`);
        }

        user.role = role;
        return this.userRepository.save(user);
    }

    /**
     * Get user's role
     */
    async getUserRole(userId: string): Promise<UserRole | null> {
        const user = await this.userRepository.findOne({
            where: { id: userId },
            select: ['id', 'role'],
        });
        return user?.role || null;
    }

    /**
     * Check if user has specific role
     */
    async userHasRole(userId: string, role: UserRole): Promise<boolean> {
        const userRole = await this.getUserRole(userId);
        return userRole === role;
    }

    /**
     * Check if user has any of the specified roles
     */
    async userHasAnyRole(userId: string, roles: UserRole[]): Promise<boolean> {
        const userRole = await this.getUserRole(userId);
        return userRole ? roles.includes(userRole) : false;
    }

    /**
     * Get users with specific role
     */
    async getUsersByRole(role: UserRole): Promise<UserEntity[]> {
        return this.userRepository.find({
            where: { role, status: UserStatus.ACTIVE },
            select: ['id', 'email', 'role', 'status', 'createdAt'],
        });
    }

    /**
     * Get user with role information
     */
    async getUserWithRole(userId: string): Promise<UserEntity | null> {
        return this.userRepository.findOne({
            where: { id: userId },
            select: ['id', 'email', 'role', 'status', 'createdAt'],
        });
    }

    // =================== PERMISSION HELPERS ===================

    /**
     * Get comprehensive user permission data in a single query
     * This optimizes the N+1 query problem by fetching all data at once
     */
    async getUserPermissionData(userId: string): Promise<{
        role: UserRole | null;
        dataAccessLevel: 'FULL' | 'LIMITED' | 'READ_ONLY' | 'NONE';
        isSystemAdmin: boolean;
        hasAdminPrivileges: boolean;
        canManageUsers: boolean;
        canAssignRoles: boolean;
        canReadSystemConfig: boolean;
        canModifySystemConfig: boolean;
    }> {
        const user = await this.userRepository.findOne({
            where: { id: userId },
            select: ['id', 'role'],
        });

        if (!user || !user.role) {
            return {
                role: null,
                dataAccessLevel: 'NONE',
                isSystemAdmin: false,
                hasAdminPrivileges: false,
                canManageUsers: false,
                canAssignRoles: false,
                canReadSystemConfig: false,
                canModifySystemConfig: false,
            };
        }

        const role = user.role;
        const isSystemAdmin = role === UserRole.SYSTEM_ADMIN;
        const hasAdminPrivileges = [UserRole.SYSTEM_ADMIN, UserRole.QC_OFFICER].includes(role);
        const canManageUsers = isSystemAdmin;
        const canAssignRoles = isSystemAdmin;
        const canReadSystemConfig = role !== UserRole.QCO;
        const canModifySystemConfig = isSystemAdmin;

        // Determine data access level
        let dataAccessLevel: 'FULL' | 'LIMITED' | 'READ_ONLY' | 'NONE';
        switch (role) {
            case UserRole.SYSTEM_ADMIN:
                dataAccessLevel = 'FULL';
                break;
            case UserRole.QC_OFFICER:
            case UserRole.QCO:
                dataAccessLevel = 'LIMITED';
                break;
            case UserRole.AUDITOR:
                dataAccessLevel = 'READ_ONLY';
                break;
            default:
                dataAccessLevel = 'NONE';
        }

        return {
            role,
            dataAccessLevel,
            isSystemAdmin,
            hasAdminPrivileges,
            canManageUsers,
            canAssignRoles,
            canReadSystemConfig,
            canModifySystemConfig,
        };
    }

    /**
     * Check if user is System Admin
     */
    async isSystemAdmin(userId: string): Promise<boolean> {
        return this.userHasRole(userId, UserRole.SYSTEM_ADMIN);
    }

    /**
     * Check if user is QC Officer
     */
    async isQcOfficer(userId: string): Promise<boolean> {
        return this.userHasRole(userId, UserRole.QC_OFFICER);
    }

    /**
     * Check if user is QCO
     */
    async isQco(userId: string): Promise<boolean> {
        return this.userHasRole(userId, UserRole.QCO);
    }

    /**
     * Check if user is Auditor
     */
    async isAuditor(userId: string): Promise<boolean> {
        return this.userHasRole(userId, UserRole.AUDITOR);
    }

    /**
     * Check if user can manage other users
     * Only System Admins can manage users
     */
    async canManageUsers(userId: string): Promise<boolean> {
        return this.isSystemAdmin(userId);
    }

    /**
     * Check if user can assign roles
     * Only System Admins can assign roles
     */
    async canAssignRoles(userId: string): Promise<boolean> {
        return this.isSystemAdmin(userId);
    }

    /**
     * Check if user has administrative privileges
     * System Admins and QC Officers have admin privileges
     */
    async hasAdminPrivileges(userId: string): Promise<boolean> {
        return this.userHasAnyRole(userId, [UserRole.SYSTEM_ADMIN, UserRole.QC_OFFICER]);
    }

    /**
     * Check if user can read system configuration
     * All roles except QCO can read system config
     */
    async canReadSystemConfig(userId: string): Promise<boolean> {
        const role = await this.getUserRole(userId);
        return role !== null && role !== UserRole.QCO;
    }

    /**
     * Check if user can modify system configuration
     * Only System Admins can modify system config
     */
    async canModifySystemConfig(userId: string): Promise<boolean> {
        return this.isSystemAdmin(userId);
    }

    // =================== ROLE-BASED DATA ACCESS ===================

    /**
     * Get user's data access level
     * Returns the scope of data the user can access
     */
    async getUserDataAccessLevel(userId: string): Promise<'FULL' | 'LIMITED' | 'READ_ONLY' | 'NONE'> {
        const role = await this.getUserRole(userId);

        switch (role) {
            case UserRole.SYSTEM_ADMIN:
                return 'FULL'; // Can access and modify all data
            case UserRole.QC_OFFICER:
                return 'LIMITED'; // Can access and modify assigned data
            case UserRole.QCO:
                return 'LIMITED'; // Can read and update specific data
            case UserRole.DISPOSITION_CONSULTANT:
                return 'LIMITED'; // Can access assigned shipments and their clients
            case UserRole.AUDITOR:
                return 'READ_ONLY'; // Can only read data
            default:
                return 'NONE'; // No access
        }
    }

    /**
     * Check if user can perform CRUD operations on a resource type
     */
    async canPerformOperation(
        userId: string,
        operation: 'create' | 'read' | 'update' | 'delete',
        resource: string,
    ): Promise<boolean> {
        const role = await this.getUserRole(userId);
        if (!role) return false;

        // System Admin can do everything
        if (role === UserRole.SYSTEM_ADMIN) {
            return true;
        }

        // Define permissions based on the matrix
        const permissions = this.getRolePermissions(role);
        const resourcePermissions = permissions[resource.toLowerCase()];

        if (!resourcePermissions) return false;

        return resourcePermissions.includes(operation) || resourcePermissions.includes('manage');
    }

    /**
     * Get role permissions based on the permission matrix
     */
    private getRolePermissions(role: UserRole): Record<string, string[]> {
        switch (role) {
            case UserRole.SYSTEM_ADMIN:
                return {
                    clients: ['manage'],
                    projects: ['manage'],
                    documents: ['manage'],
                    products: ['manage'],
                    users: ['manage'],
                    system_config: ['manage'],
                };
            case UserRole.QC_OFFICER:
                return {
                    clients: ['create', 'read', 'update', 'delete'],
                    projects: ['manage'],
                    documents: ['create', 'read', 'update', 'delete'],
                    products: ['create', 'read', 'update', 'delete'],
                    users: ['read'],
                    system_config: ['read'],
                };
            case UserRole.QCO:
                return {
                    clients: ['read'],
                    projects: ['read', 'update'],
                    documents: ['read', 'update'],
                    products: ['read', 'update'],
                    users: ['read'],
                };
            case UserRole.DISPOSITION_CONSULTANT:
                return {
                    clients: ['read'],
                    shipments: ['read', 'update'],
                    documents: ['read'],
                    products: ['read'],
                    users: ['read'],
                };
            case UserRole.AUDITOR:
                return {
                    clients: ['read'],
                    projects: ['read'],
                    documents: ['read'],
                    products: ['read'],
                    users: ['read'],
                    system_config: ['read'],
                };
            default:
                return {};
        }
    }
}

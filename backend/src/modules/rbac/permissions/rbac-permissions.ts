import { AbilityBuilder } from '@casl/ability';
import { CaslAction } from '@qc/modules/casl/enums';
import { AppAbility } from '@qc/modules/casl/types';
import { UserBasicInfo } from '@qc/modules/users';
import { UserRole } from '@qc/shared/enums';

// Define subjects for RBAC permissions
export enum RbacSubjects {
    CLIENTS = 'clients',
    PROJECTS = 'projects',
    DOCUMENTS = 'documents',
    PRODUCTS = 'products',
    USERS = 'users',
    SYSTEM_CONFIG = 'system_config',
    SHIPMENTS = 'shipments',
}

export interface UserWithRoleInfo extends UserBasicInfo {
    role: UserRole;
}

/**
 * Define RBAC abilities based on the permission matrix
 */
export function defineRbacAbilities(user: UserWithRoleInfo, builder: AbilityBuilder<AppAbility>): void {
    const { can } = builder;

    if (!user.role) {
        // No role assigned, no permissions
        return;
    }

    switch (user.role) {
        case UserRole.SYSTEM_ADMIN:
            // System Admin: Manage (Full CRUD) on everything
            can(CaslAction.Manage, RbacSubjects.CLIENTS);
            can(CaslAction.Manage, RbacSubjects.PROJECTS);
            can(CaslAction.Manage, RbacSubjects.DOCUMENTS);
            can(CaslAction.Manage, RbacSubjects.PRODUCTS);
            can(CaslAction.Manage, RbacSubjects.USERS);
            can(CaslAction.Manage, RbacSubjects.SYSTEM_CONFIG);
            can(CaslAction.Manage, RbacSubjects.SHIPMENTS);
            break;

        case UserRole.QC_OFFICER:
        case UserRole.QCO: // Legacy role, same permissions as QC_OFFICER
            // QC Officer permissions based on matrix
            can([CaslAction.Create, CaslAction.Read, CaslAction.Update, CaslAction.Delete], RbacSubjects.CLIENTS);
            can(CaslAction.Manage, RbacSubjects.PROJECTS);
            can([CaslAction.Create, CaslAction.Read, CaslAction.Update, CaslAction.Delete], RbacSubjects.DOCUMENTS);
            can([CaslAction.Create, CaslAction.Read, CaslAction.Update, CaslAction.Delete], RbacSubjects.PRODUCTS);
            can(CaslAction.Read, RbacSubjects.USERS);
            can(CaslAction.Read, RbacSubjects.SYSTEM_CONFIG);
            can(CaslAction.Manage, RbacSubjects.SHIPMENTS);
            break;

        case UserRole.DISPOSITION_CONSULTANT:
            // Disposition Consultant: Read clients, read+update shipments, read documents/products
            can(CaslAction.Read, RbacSubjects.CLIENTS);
            can([CaslAction.Read, CaslAction.Update], RbacSubjects.SHIPMENTS);
            can(CaslAction.Read, RbacSubjects.DOCUMENTS);
            can(CaslAction.Read, RbacSubjects.PRODUCTS);
            can(CaslAction.Read, RbacSubjects.USERS);
            break;

        case UserRole.DIRECTOR:
        case UserRole.AUDITOR:
            // Auditor/Director: Read-only access to everything
            can(CaslAction.Read, RbacSubjects.CLIENTS);
            can(CaslAction.Read, RbacSubjects.PROJECTS);
            can(CaslAction.Read, RbacSubjects.DOCUMENTS);
            can(CaslAction.Read, RbacSubjects.PRODUCTS);
            can(CaslAction.Read, RbacSubjects.USERS);
            can(CaslAction.Read, RbacSubjects.SYSTEM_CONFIG);
            can(CaslAction.Read, RbacSubjects.SHIPMENTS);
            break;

        default:
            // Unknown role, no permissions
            break;
    }
}

/**
 * Helper function to get permission summary for a role
 */
export function getRolePermissionSummary(role: UserRole): Record<string, string[]> {
    const permissions: Record<string, string[]> = {};

    switch (role) {
        case UserRole.SYSTEM_ADMIN:
            permissions[RbacSubjects.CLIENTS] = ['manage'];
            permissions[RbacSubjects.PROJECTS] = ['manage'];
            permissions[RbacSubjects.DOCUMENTS] = ['manage'];
            permissions[RbacSubjects.PRODUCTS] = ['manage'];
            permissions[RbacSubjects.USERS] = ['manage'];
            permissions[RbacSubjects.SYSTEM_CONFIG] = ['manage'];
            break;

        case UserRole.QC_OFFICER:
        case UserRole.QCO: // Legacy role, same permissions as QC_OFFICER
            permissions[RbacSubjects.CLIENTS] = ['create', 'read', 'update', 'delete'];
            permissions[RbacSubjects.PROJECTS] = ['manage'];
            permissions[RbacSubjects.DOCUMENTS] = ['create', 'read', 'update', 'delete'];
            permissions[RbacSubjects.PRODUCTS] = ['create', 'read', 'update', 'delete'];
            permissions[RbacSubjects.USERS] = ['read'];
            permissions[RbacSubjects.SYSTEM_CONFIG] = ['read'];
            break;

        case UserRole.DISPOSITION_CONSULTANT:
            permissions[RbacSubjects.CLIENTS] = ['read'];
            permissions[RbacSubjects.SHIPMENTS] = ['read', 'update'];
            permissions[RbacSubjects.DOCUMENTS] = ['read'];
            permissions[RbacSubjects.PRODUCTS] = ['read'];
            permissions[RbacSubjects.USERS] = ['read'];
            break;

        case UserRole.DIRECTOR:
        case UserRole.AUDITOR:
            permissions[RbacSubjects.CLIENTS] = ['read'];
            permissions[RbacSubjects.PROJECTS] = ['read'];
            permissions[RbacSubjects.DOCUMENTS] = ['read'];
            permissions[RbacSubjects.PRODUCTS] = ['read'];
            permissions[RbacSubjects.USERS] = ['read'];
            permissions[RbacSubjects.SYSTEM_CONFIG] = ['read'];
            break;
    }

    return permissions;
}

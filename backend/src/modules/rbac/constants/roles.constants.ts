import { UserRole } from '@qc/shared/enums';

// Role hierarchy levels (lower numbers = higher authority)
export const ROLE_HIERARCHY = {
    [UserRole.SYSTEM_ADMIN]: 1,
    [UserRole.QC_OFFICER]: 2,
    [UserRole.DISPOSITION_CONSULTANT]: 3,
    [UserRole.AUDITOR]: 4,
} as const;

// Role descriptions
export const ROLE_DESCRIPTIONS = {
    [UserRole.SYSTEM_ADMIN]: 'Full system access with administrative privileges',
    [UserRole.QC_OFFICER]: 'Creates and manages clients, oversees disposition processes, assigns tasks to consultants',
    [UserRole.DISPOSITION_CONSULTANT]:
        'Reviews documentation for release decisions, makes product release determinations',
    [UserRole.AUDITOR]: 'Read-only access to system data for compliance reporting and process review',
} as const;

// Helper to check if a role is valid
export function isValidRole(role: string): role is UserRole {
    return Object.values(UserRole).includes(role as UserRole);
}

// Helper to get role hierarchy level
export function getRoleHierarchy(role: UserRole): number {
    return ROLE_HIERARCHY[role];
}

// Helper to check if role A has higher authority than role B
export function hasHigherAuthority(roleA: UserRole, roleB: UserRole): boolean {
    return ROLE_HIERARCHY[roleA] < ROLE_HIERARCHY[roleB];
}

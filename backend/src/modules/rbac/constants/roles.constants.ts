import { UserRole } from '@qc/shared/enums';

// Role hierarchy levels (lower numbers = higher authority)
export const ROLE_HIERARCHY = {
    [UserRole.SYSTEM_ADMIN]: 1,
    [UserRole.QC_OFFICER]: 2,
    [UserRole.QCO]: 2, // Legacy role, same level as QC_OFFICER
    [UserRole.AUDITOR]: 3,
    [UserRole.DIRECTOR]: 3, // Same level as Auditor
} as const;

// Role descriptions
export const ROLE_DESCRIPTIONS = {
    [UserRole.SYSTEM_ADMIN]: 'Full system access with administrative privileges',
    [UserRole.QC_OFFICER]: 'Creates and manages clients, oversees disposition processes, reviews documentation for release decisions',
    [UserRole.QCO]: 'Creates and manages clients, oversees disposition processes, reviews documentation for release decisions',
    [UserRole.AUDITOR]: 'Read-only access to system data for compliance reporting and process review',
    [UserRole.DIRECTOR]: 'Read-only access to system data for compliance reporting and process review',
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

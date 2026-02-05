import { UserRole } from '@qc/shared/enums';

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
    [UserRole.SYSTEM_ADMIN]: 'Full system access with administrative privileges. Can manage all users, system settings, and has complete control over the platform.',
    [UserRole.QC_OFFICER]: 'Creates and manages clients, oversees disposition processes, reviews documentation for release decisions. Has full access to client and product management.',
    [UserRole.QCO]: 'Creates and manages clients, oversees disposition processes, reviews documentation for release decisions. Has full access to client and product management.',
    [UserRole.DISPOSITION_CONSULTANT]: 'Reviews and updates assigned dispositions. Can view client information for assigned shipments and access related documentation.',
    [UserRole.AUDITOR]: 'Read-only access to system data for compliance reporting and process review. Cannot modify any data but can view all information.',
    [UserRole.DIRECTOR]: 'Read-only access to system data for compliance reporting and process review. Cannot modify any data but can view all information.',
};

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
    [UserRole.SYSTEM_ADMIN]: [
        'Manage all users and roles',
        'Configure system settings',
        'Full access to all modules',
        'Create, read, update, delete all data',
        'System administration tasks'
    ],
    [UserRole.QC_OFFICER]: [
        'Create and manage client records',
        'Manage products and organizations',
        'Oversee disposition processes',
        'Review documentation for release decisions',
        'View user information',
        'Read system configuration'
    ],
    [UserRole.QCO]: [
        'Create and manage client records',
        'Manage products and organizations',
        'Oversee disposition processes',
        'Review documentation for release decisions',
        'View user information',
        'Read system configuration'
    ],
    [UserRole.DISPOSITION_CONSULTANT]: [
        'View and update assigned dispositions',
        'View client information for assigned shipments',
        'View documents and products',
        'View user information',
    ],
    [UserRole.AUDITOR]: [
        'View all client information',
        'View all project data',
        'View all documents',
        'View all product information',
        'View user information',
        'Generate compliance reports'
    ],
    [UserRole.DIRECTOR]: [
        'View all client information',
        'View all project data',
        'View all documents',
        'View all product information',
        'View user information',
        'Generate compliance reports'
    ],
};

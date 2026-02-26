import { OrganizationType } from '../../../enums/clients/organization-type.enum';

export class ProductOrganizationRoleResponseDto {
    /**
     * Unique identifier for the product organization role
     * @example 'f47ac10b-58cc-4372-a567-0e02b2c3d479'
     */
    id: string;

    /**
     * Product ID
     * @example 'f47ac10b-58cc-4372-a567-0e02b2c3d479'
     */
    productId: string;

    /**
     * Organization ID
     * @example 'f47ac10b-58cc-4372-a567-0e02b2c3d480'
     */
    organizationId: string;

    organizationName?: string;

    /**
     * Role type for this organization
     * @example 'FABRICATOR'
     */
    roleType: OrganizationType;

    /**
     * If multiple organizations for same role, indicates primary
     * @example true
     */
    isPrimaryForRole: boolean;

    /**
     * Specific notes for this organization role
     * @example 'Primary fabricator for North American distribution'
     */
    notes?: string;

    /**
     * Creation timestamp
     * @example '2024-01-15T10:30:00.000Z'
     */
    createdAt: Date;

    /**
     * Last update timestamp
     * @example '2024-01-15T14:25:00.000Z'
     */
    updatedAt: Date;
} 
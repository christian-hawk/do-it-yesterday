import { IsNotEmpty, IsString, IsOptional, IsEnum, MaxLength } from 'class-validator';
import { OrganizationType } from '../../../enums/clients';

export class CreateOrganizationRequestDto {
    /**
     * Name of the organization
     * @example 'ACME Pharmaceuticals Canada Inc.'
     */
    @IsNotEmpty()
    @IsString()
    @MaxLength(255)
    organizationName: string;

    /**
     * Physical address of the organization
     * @example '123 Business Parkway, Suite 400, Toronto'
     */
    @IsOptional()
    @IsString()
    @MaxLength(500)
    address?: string;

    /**
     * Type of organization (MANUFACTURER, IMPORTER, DISTRIBUTOR, etc.)
     * @example 'IMPORTER'
     */
    @IsNotEmpty()
    @IsEnum(OrganizationType)
    organizationType: OrganizationType;

    /**
     * Drug Establishment Licence Number
     * @example '3-001234 - B'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    delNumber?: string;

    /**
     * Natural Health Product Site Licence Number
     * @example 'NHP-001234'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    nhpSiteLicence?: string;

    /**
     * Medical Device Establishment Licence Number
     * @example 'MDEL-001234'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    mdelNumber?: string;

    /**
     * Dealer's Licence Number
     * @example 'DL-001234'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    dealersLicence?: string;

    /**
     * General notes for the organization
     * @example 'Primary importer for European pharmaceutical products'
     */
    @IsOptional()
    @IsString()
    notes?: string;
} 
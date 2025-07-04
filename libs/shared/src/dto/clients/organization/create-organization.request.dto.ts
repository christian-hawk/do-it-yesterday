import { IsNotEmpty, IsString, IsOptional, IsEnum, MaxLength, IsBoolean } from 'class-validator';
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
     * Whether organization has a Drug Establishment Licence
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    hasDel?: boolean;

    /**
     * Drug Establishment Licence Number
     * @example '3-001234 - B'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    delNumber?: string;

    /**
     * Whether organization has an NHP Site Licence
     * @example false
     */
    @IsOptional()
    @IsBoolean()
    hasNhpSiteLicence?: boolean;

    /**
     * Natural Health Product Site Licence Number
     * @example 'NHP-001234'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    nhpSiteLicence?: string;

    /**
     * Whether organization has a Medical Device Establishment Licence
     * @example false
     */
    @IsOptional()
    @IsBoolean()
    hasMdel?: boolean;

    /**
     * Medical Device Establishment Licence Number
     * @example 'MDEL-001234'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    mdelNumber?: string;

    /**
     * Whether organization has a Dealer's Licence
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    hasDealersLicence?: boolean;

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
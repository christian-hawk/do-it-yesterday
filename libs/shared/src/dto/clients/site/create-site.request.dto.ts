import { IsNotEmpty, IsString, IsOptional, IsBoolean, MaxLength } from 'class-validator';

export class CreateSiteRequestDto {
    /**
     * Name of the manufacturing or business site
     * @example 'MANUFACTURECO EUROPE S.p.A.'
     */
    @IsNotEmpty()
    @IsString()
    @MaxLength(255)
    siteName: string;

    /**
     * Physical address of the site
     * @example '123 Industrial Zone, Milan'
     */
    @IsOptional()
    @IsString()
    @MaxLength(500)
    address?: string;

    /**
     * Country where the site is located
     * @example 'Italy'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    country?: string;

    /**
     * Whether the site has a Drug Establishment Licence
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    hasDel?: boolean;

    /**
     * Whether the site has a Natural Health Product Site Licence
     * @example false
     */
    @IsOptional()
    @IsBoolean()
    hasNhpSiteLicence?: boolean;

    /**
     * Whether the site has a Medical Device Establishment Licence
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    hasMdel?: boolean;

    /**
     * Whether the site is in a Mutual Recognition Agreement country
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    isMra?: boolean;

    /**
     * General notes for the site
     * @example 'Primary manufacturing facility for solid dosage forms'
     */
    @IsOptional()
    @IsString()
    notes?: string;
} 
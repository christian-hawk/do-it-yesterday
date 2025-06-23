import { IsString, IsOptional, IsBoolean, MaxLength } from 'class-validator';

export class UpdateSiteDto {
    @IsOptional()
    @IsString()
    @MaxLength(255)
    siteName?: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    address?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    country?: string;

    @IsOptional()
    @IsBoolean()
    hasDel?: boolean;

    @IsOptional()
    @IsBoolean()
    hasNhpSiteLicence?: boolean;

    @IsOptional()
    @IsBoolean()
    hasMdel?: boolean;

    @IsOptional()
    @IsBoolean()
    isMra?: boolean;

    @IsOptional()
    @IsString()
    notes?: string;
} 
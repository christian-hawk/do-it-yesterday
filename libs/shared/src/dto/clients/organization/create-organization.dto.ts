import { IsNotEmpty, IsString, IsOptional, IsEnum, IsUUID, MaxLength } from 'class-validator';
import { OrganizationType } from '../../../enums/clients';

export class CreateOrganizationDto {
    @IsNotEmpty()
    @IsString()
    @MaxLength(255)
    organizationName: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    address?: string;

    @IsNotEmpty()
    @IsEnum(OrganizationType)
    organizationType: OrganizationType;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    delNumber?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    nhpSiteLicence?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    mdelNumber?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    dealersLicence?: string;

    @IsOptional()
    @IsString()
    notes?: string;

    @IsNotEmpty()
    @IsUUID()
    clientRecordId: string;
} 
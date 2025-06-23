import { IsString, IsOptional, IsUUID, MaxLength } from 'class-validator';

export class UpdateProductDto {
    @IsOptional()
    @IsString()
    @MaxLength(255)
    productName?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    alternateName?: string;

    @IsOptional()
    @IsUUID()
    mahOrganizationId?: string;

    @IsOptional()
    @IsString()
    discontinuationNotes?: string;

    @IsOptional()
    @IsString()
    approvalLaunchNotes?: string;

    @IsOptional()
    @IsUUID()
    clientRecordId?: string;
} 
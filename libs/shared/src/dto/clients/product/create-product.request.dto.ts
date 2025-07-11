import { IsNotEmpty, IsString, IsOptional, IsUUID, MaxLength } from 'class-validator';

export class CreateProductRequestDto {
    /**
     * Official name of the product
     * @example 'MediProduct'
     */
    @IsNotEmpty()
    @IsString()
    @MaxLength(255)
    productName: string;

    /**
     * Alternate name or research code for the product
     * @example 'MPD-123'
     */
    @IsOptional()
    @IsString()
    @MaxLength(255)
    alternateName?: string;

    /**
     * Marketing Authorization Holder organization ID
     * @example 'a1b2c3d4-e5f6-7890-1234-567890abcdef'
     */
    @IsOptional()
    @IsUUID()
    mahOrganizationId?: string;

    /**
     * Notes on product discontinuation or status
     * @example 'Product discontinued as of Q2 2024 due to regulatory changes'
     */
    @IsOptional()
    @IsString()
    discontinuationNotes?: string;

    /**
     * Notes on Health Canada approval and launch dates
     * @example 'HC approval received March 2023, launched May 2023'
     */
    @IsOptional()
    @IsString()
    approvalLaunchNotes?: string;
}

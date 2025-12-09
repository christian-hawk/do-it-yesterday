import { ApiProperty } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Expose } from 'class-transformer';

export class DocumentComparisonQueryDto {
    @ApiProperty({ required: false, description: 'Page number', example: 1 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page?: number = 1;

    @ApiProperty({ required: false, description: 'Items per page (max 100)', example: 20 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit?: number = 20;

    @ApiProperty({
        required: false,
        description: 'Filter by specific document IDs',
        example: ['a1b2c3d4-e5f6-7890-1234-567890abcdef', 'b2c3d4e5-f6a7-8901-2345-67890abcdef0'],
        type: [String],
    })
    @IsOptional()
    @Transform(({ value }) => (typeof value === 'string' ? value.split(',') : value))
    @IsArray()
    @IsUUID('4', { each: true })
    ids?: string[];

    @ApiProperty({ required: false, description: 'Filter by document type', example: 'Finished Product Specification' })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    specificationType?: string;

    @ApiProperty({ required: false, description: 'Filter by product ID', example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
    @IsOptional()
    @IsUUID()
    productId?: string;

    @ApiProperty({ required: false, description: 'Filter by organization/client ID', example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
    @IsOptional()
    @IsUUID()
    organizationId?: string;

    @ApiProperty({ required: false, description: 'Search across document number, product name, organization name', example: 'MBR' })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    search?: string;

    @ApiProperty({ required: false, description: 'Filter documents with/without file paths', example: true })
    @IsOptional()
    @Type(() => Boolean)
    @IsBoolean()
    hasFilePath?: boolean;
}

export class DocumentComparisonResponseDto {
    @ApiProperty({ description: 'Specification ID' })
    @Expose()
    id: string;

    @ApiProperty({ description: 'Product ID' })
    @Expose()
    productId: string;

    @ApiProperty({ description: 'Product name' })
    @Expose()
    productName: string;

    @ApiProperty({ description: 'Client product number', required: false })
    @Expose()
    clientProductNumber?: string;

    @ApiProperty({ description: 'Type of specification', example: 'MBR' })
    @Expose()
    specificationType: string;

    @ApiProperty({ description: 'Document/Spec Number', example: 'MPS MBR CO# 24008' })
    @Expose()
    documentNumber: string;

    @ApiProperty({ description: 'Revision number/identifier', required: false })
    @Expose()
    revision?: string;

    @ApiProperty({ description: 'Date of this revision', required: false })
    @Expose()
    revisionDate?: Date;

    @ApiProperty({ description: 'Effective date of this revision', required: false })
    @Expose()
    effectiveDate?: Date;

    @ApiProperty({ description: 'Brief description or title of the spec', required: false })
    @Expose()
    description?: string;

    @ApiProperty({ description: 'Related specification quantity', required: false })
    @Expose()
    relatedSpecQty?: string;

    @ApiProperty({ description: 'Is this a Master Specification?', required: false })
    @Expose()
    isMaster?: boolean;

    @ApiProperty({ description: 'Link or path to the actual document', required: false })
    @Expose()
    filePathOrReference?: string;

    @ApiProperty({ description: 'Is this the current active version?' })
    @Expose()
    isCurrentVersion: boolean;

    @ApiProperty({ description: 'Source organization ID', required: false })
    @Expose()
    sourceOrganizationId?: string;

    @ApiProperty({ description: 'Source organization name', required: false })
    @Expose()
    sourceOrganizationName?: string;

    @ApiProperty({ description: 'Is regulatory review required for this spec?' })
    @Expose()
    regulatoryReviewRequired: boolean;

    @ApiProperty({ description: 'Array of organization names associated with the product', type: [String] })
    @Expose()
    organizationNames: string[];

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @Expose()
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @Expose()
    updatedAt: Date;
}


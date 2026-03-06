import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, IsOptional, IsBoolean, IsUUID, MaxLength, IsDate } from 'class-validator';
import { Type } from 'class-transformer';

export const ALLOWED_COMPONENT_TYPES = [
    'Primary Label – Front',
    'Primary Label – Back',
    'Secondary Label – Front',
    'Secondary Label – Back',
    'Insert',
    'French Insert',
    'Other Component',
] as const;

export class CreatePackagingComponentDto {
    @ApiProperty({ description: 'Product ID' })
    @IsUUID()
    productId: string;

    @ApiProperty({ enum: ALLOWED_COMPONENT_TYPES })
    @IsIn(ALLOWED_COMPONENT_TYPES as unknown as string[])
    componentType: string;

    @ApiProperty({ description: 'Internal number or code for the component' })
    @IsString()
    @MaxLength(100)
    componentNumberCode: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(50)
    revision?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @Type(() => Date)
    @IsDate()
    revisionDate?: Date;

    @ApiProperty({ required: false })
    @IsOptional()
    @Type(() => Date)
    @IsDate()
    qaReviewDate?: Date;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    description?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(50)
    upcGtin?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsUUID()
    specificationId?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsBoolean()
    isCurrentVersion?: boolean;
}

export class UpdatePackagingComponentDto {
    @ApiProperty({ required: false, enum: ALLOWED_COMPONENT_TYPES })
    @IsOptional()
    @IsIn(ALLOWED_COMPONENT_TYPES as unknown as string[])
    componentType?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    componentNumberCode?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(50)
    revision?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @Type(() => Date)
    @IsDate()
    revisionDate?: Date;

    @ApiProperty({ required: false })
    @IsOptional()
    @Type(() => Date)
    @IsDate()
    qaReviewDate?: Date;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    description?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(50)
    upcGtin?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsUUID()
    specificationId?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsBoolean()
    isCurrentVersion?: boolean;
}

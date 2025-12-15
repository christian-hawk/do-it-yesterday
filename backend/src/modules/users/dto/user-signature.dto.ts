import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString, IsUUID, Min } from 'class-validator';

export class UserSignatureResponseDto {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
    id: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
    userId: string;

    @ApiProperty({ example: 1 })
    version: number;

    @ApiProperty({ example: 's3://bucket/signatures/user-id/v1/signature.png' })
    storageUri: string;

    @ApiProperty({ example: 'signature.png' })
    originalFilename: string;

    @ApiProperty({ example: 'image/png' })
    mimeType: string;

    @ApiProperty({ example: 12345 })
    fileSize: number;

    @ApiProperty({ example: true })
    isCurrent: boolean;

    @ApiProperty({ example: '2025-04-16T17:01:15.000Z', nullable: true })
    supersededAt: Date | null;

    @ApiProperty()
    createdAt: Date;

    @ApiProperty()
    updatedAt: Date;

    @ApiProperty({ example: 'https://signed-url.s3.amazonaws.com/...' })
    signedUrl?: string;
}

export class CreateUserSignatureDto {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
    @IsUUID()
    @IsNotEmpty()
    userId: string;

    @ApiProperty({ example: 'signature.png' })
    @IsString()
    @IsNotEmpty()
    originalFilename: string;

    @ApiProperty({ example: 'image/png' })
    @IsString()
    @IsNotEmpty()
    mimeType: string;

    @ApiProperty({ example: 12345 })
    @IsInt()
    @Min(1)
    fileSize: number;
}

/**
 * DTO for signature data used in PDF generation
 * Includes signature image URL and metadata for signature block
 */
export class SignatureDataForPdfDto {
    @ApiProperty({ example: 'https://signed-url.s3.amazonaws.com/...' })
    signatureUrl: string;

    @ApiProperty({ example: 'John Doe' })
    signerName: string;

    @ApiProperty({ example: 'john.doe@example.com' })
    signerEmail?: string;

    @ApiProperty({ example: 'I approve this document' })
    signingReason: string;

    @ApiProperty({ example: '2025-04-16T17:01:15.000Z' })
    signingTime: Date;

    @ApiProperty({ example: 'F9D141B8F7C748A2A23888A68BD1FEED' })
    signatureId: string;

    @ApiProperty({ example: 1 })
    version?: number;
}

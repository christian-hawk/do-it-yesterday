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

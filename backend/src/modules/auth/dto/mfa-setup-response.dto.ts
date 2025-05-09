import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { MfaType } from '../enums';

export class MfaSetupResponseDto {
    @Expose()
    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'MFA method ID',
    })
    @IsUUID()
    @IsNotEmpty()
    id: string;

    @Expose()
    @ApiProperty({
        enum: MfaType,
        example: MfaType.TOTP,
        description: 'Type of MFA method that was set up',
    })
    @IsEnum(MfaType)
    @IsNotEmpty()
    methodType: MfaType;

    @Expose()
    @ApiProperty({
        example: 'otpauth://totp/Example:alice@google.com?secret=JBSWY3DPEHPK3PXP&issuer=Example',
        description: 'TOTP URI for QR code (only for TOTP method)',
        required: false,
    })
    @IsOptional()
    @IsString()
    otpAuthUri?: string;

    @Expose()
    @ApiProperty({
        example: 'JBSWY3DPEHPK3PXP',
        description: 'Secret key for manual entry (only for TOTP method)',
        required: false,
    })
    @IsOptional()
    @IsString()
    secretKey?: string;
}

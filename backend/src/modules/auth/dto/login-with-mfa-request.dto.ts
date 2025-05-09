import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, Length, Matches } from 'class-validator';

export class LoginWithMfaRequestDto {
    @ApiProperty({
        example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        description: 'Temporary auth token received after successful password authentication',
        required: true,
    })
    @IsNotEmpty()
    @IsString()
    temporaryToken: string;

    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'MFA method ID to use for verification',
        required: true,
    })
    @IsNotEmpty()
    @IsUUID()
    mfaMethodId: string;

    @ApiProperty({
        example: '123456',
        description: 'OTP code (6 digits for TOTP/SMS, 8 alphanumeric for Email)',
        required: true,
    })
    @IsNotEmpty()
    @IsString()
    @Length(6, 8)
    @Matches(/^[a-zA-Z0-9]+$/, {
        message: 'OTP code must contain only alphanumeric characters',
    })
    code: string;
}

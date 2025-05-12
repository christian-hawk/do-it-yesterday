import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { MfaType } from '../enums';

export class MfaSetupRequestDto {
    @ApiProperty({
        enum: MfaType,
        example: MfaType.TOTP,
        description: 'Type of MFA method to set up',
        required: true,
    })
    @IsNotEmpty()
    @IsEnum(MfaType)
    type: MfaType;

    @ApiProperty({
        example: '+1234567890',
        description: 'Phone number (for SMS) or email address (for Email OTP)',
        required: false,
    })
    @IsOptional()
    @IsString()
    identifier?: string;
}

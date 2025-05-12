import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length, Matches } from 'class-validator';

export class ChallengeVerifyMFARequestDto {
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

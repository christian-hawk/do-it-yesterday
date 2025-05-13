import { ApiProperty } from '@nestjs/swagger';
import { ChallengeBaseResponseDto } from './challenge-base-response.dto';
import { Expose } from 'class-transformer';
import { IsOptional } from 'class-validator';

export class ChallengeInitMFAResponseDto extends ChallengeBaseResponseDto {
    @Expose()
    @ApiProperty({
        example:
            'otpauth://totp/QC%20App:maciej%40rybczonek.pl?secret=OIVHWEIZIF5DEJ2K&period=30&digits=6&algorithm=SHA1&issuer=QC%20App',
        description: 'OTP QR Code',
    })
    @IsOptional()
    otpAuthUri?: string;

    @Expose()
    @ApiProperty({ example: 'OIVHWEIZIF5DEJ2K', description: 'OTP secret code (TOTP only)' })
    @IsOptional()
    secretKey?: string;
}

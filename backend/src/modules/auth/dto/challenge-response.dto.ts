import { ApiProperty } from '@nestjs/swagger';
import { Challenge } from '../interfaces';
import { Expose } from 'class-transformer';
import { IsOptional } from 'class-validator';

export class ChallengeResponseDto {
    @Expose()
    @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'JWT Auth Challenge Token' })
    @IsOptional()
    authChallengeToken: string;

    @Expose()
    @ApiProperty({ example: {}, description: 'Challenge details' })
    @IsOptional()
    challenge?: Challenge;

    @Expose()
    @ApiProperty({ example: {}, description: 'OTP QR Code' })
    @IsOptional()
    otpAuthUri?: string;

    @Expose()
    @ApiProperty({ example: {}, description: 'OTP secret code (TOTP only)' })
    @IsOptional()
    secretKey?: string;
}

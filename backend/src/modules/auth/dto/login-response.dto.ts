import { ApiProperty } from '@nestjs/swagger';
import { Challenge } from '../interfaces';
import { Expose } from 'class-transformer';
import { IsOptional } from 'class-validator';

export class LoginResponseDto {
    @Expose()
    @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'JWT Auth Challenge Token' })
    @IsOptional()
    authChallengeToken?: string;

    @Expose()
    @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'JWT Access Token' })
    @IsOptional()
    accessToken: string;

    @Expose()
    @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'JWT Refresh Token' })
    @IsOptional()
    refreshToken?: string;

    @Expose()
    @ApiProperty({ example: {}, description: 'Challenge details' })
    @IsOptional()
    challenge?: Challenge;
}

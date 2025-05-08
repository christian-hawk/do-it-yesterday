import { ApiProperty } from '@nestjs/swagger';
import { AuthTokens } from '@qc/modules/auth/interfaces';
import { Expose } from 'class-transformer';
import { IsNotEmpty } from 'class-validator';

export class LoginResponseDto implements AuthTokens {
    @Expose()
    @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'JWT Access Token' })
    @IsNotEmpty()
    accessToken: string;

    @Expose()
    @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'JWT Refresh Token' })
    @IsNotEmpty()
    refreshToken: string;
}

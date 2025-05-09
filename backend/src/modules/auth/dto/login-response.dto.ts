import { ApiProperty } from '@nestjs/swagger';
import { MfaMethod } from '../interfaces';
import { Expose } from 'class-transformer';
import { IsNotEmpty, IsOptional } from 'class-validator';

export class LoginResponseDto {
    @Expose()
    @ApiProperty({ example: true, description: 'Is MFA required' })
    @IsNotEmpty()
    requiresMfa: boolean;

    @Expose()
    @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'JWT Access Token' })
    @IsNotEmpty()
    accessToken: string;

    @Expose()
    @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'JWT Refresh Token' })
    @IsOptional()
    refreshToken?: string;

    @Expose()
    @ApiProperty({ example: [], description: 'Available MFA methods' })
    @IsOptional()
    mfaMethods?: Pick<MfaMethod, 'id' | 'type' | 'identifier'>[];
}

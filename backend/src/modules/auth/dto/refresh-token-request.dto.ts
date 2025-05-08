import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { RefreshTokenPayload } from '../interfaces';

export class RefreshTokenRequestDto implements RefreshTokenPayload {
    @IsNotEmpty()
    @IsString()
    @ApiProperty({ description: 'Refresh token' })
    refreshToken: string;
}

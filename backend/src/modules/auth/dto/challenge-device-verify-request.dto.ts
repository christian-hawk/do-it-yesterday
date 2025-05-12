import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ChallengeDeviceVerifyRequestDto {
    @ApiProperty({
        example: 'abc123de',
        description: 'Device verification code',
        required: true,
    })
    @IsNotEmpty()
    @IsString()
    code: string;
}

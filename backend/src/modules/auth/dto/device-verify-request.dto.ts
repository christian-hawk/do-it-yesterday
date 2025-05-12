import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class DeviceVerifyRequestDto {
    @ApiProperty({
        example: 'abc123def456',
        description: 'Device verification token',
        required: true,
    })
    @IsNotEmpty()
    @IsString()
    token: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty } from 'class-validator';

export class VerifyEmailRequestDto {
    @ApiProperty({
        example: 'd6fdfe06cee8395efb3985b8ccda6266136a5e0658a39ec373960fe2f884f40a',
        description: 'Verification token',
        required: true,
    })
    @IsNotEmpty()
    token: string;
}

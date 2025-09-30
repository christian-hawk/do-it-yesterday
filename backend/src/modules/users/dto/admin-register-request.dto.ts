import { IsEmail, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class AdminRegisterRequestDto {
    @ApiProperty({
        example: 'user@example.com',
        description: 'User email address',
    })
    @IsNotEmpty()
    @IsEmail()
    @Transform(({ value }: { value: string }) => value.toLowerCase())
    email: string;
}

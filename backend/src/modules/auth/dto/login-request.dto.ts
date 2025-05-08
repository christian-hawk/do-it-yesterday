import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';

export class LoginRequestDto {
    @ApiProperty({
        example: 'test@example.com',
        description: 'User email address for login',
        required: true,
    })
    @IsNotEmpty()
    @IsEmail()
    email: string;

    @ApiProperty({
        example: 'Password123!',
        description: 'User password for login',
        required: true,
    })
    @IsNotEmpty()
    password: string;
}

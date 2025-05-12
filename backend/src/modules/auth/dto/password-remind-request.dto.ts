import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';

export class PasswordRemindRequestDto {
    @ApiProperty({
        example: 'user@example.com',
        description: 'The email address of the user requesting a password reset',
        required: true,
    })
    @IsNotEmpty()
    @IsEmail()
    email: string;
}

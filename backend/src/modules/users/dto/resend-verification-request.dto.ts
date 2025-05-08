import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';
import { ResendVerificationPayload } from '../interfaces';

export class ResendVerificationRequestDto implements ResendVerificationPayload {
    @ApiProperty({
        example: 'user@example.com',
        description: 'The email address of the user requesting a password reset',
        required: true,
    })
    @IsNotEmpty()
    @IsEmail()
    email: string;
}

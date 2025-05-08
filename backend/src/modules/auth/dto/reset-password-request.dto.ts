import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, MaxLength, MinLength } from 'class-validator';
import { ResetPasswordPayload } from '../interfaces';

export class ResetPasswordRequestDto implements ResetPasswordPayload {
    @ApiProperty({
        example: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2',
        description: 'The password reset token received via email',
        required: true,
    })
    @IsNotEmpty()
    token: string;

    @ApiProperty({
        example: 'NewSecureP@ss1',
        description: 'The new password for the user (8-100 characters)',
        minLength: 8,
        maxLength: 100,
        required: true,
    })
    @IsNotEmpty()
    @MinLength(8, { message: 'Password must be at least 8 characters long' })
    @MaxLength(100, { message: 'Password must be at most 100 characters long' })
    newPassword: string;
}

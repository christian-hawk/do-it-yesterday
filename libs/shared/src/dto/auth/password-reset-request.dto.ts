import { IsNotEmpty, MaxLength, MinLength } from 'class-validator';

export class PasswordResetRequestDto {
    @IsNotEmpty()
    token: string;

    @IsNotEmpty()
    @MinLength(8, { message: 'Password must be at least 8 characters long' })
    @MaxLength(100, { message: 'Password must be at most 100 characters long' })
    newPassword: string;
}

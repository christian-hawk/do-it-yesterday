import { IsEmail, IsNotEmpty } from 'class-validator';

export class ResendVerificationRequestDto {
    @IsNotEmpty()
    @IsEmail()
    email: string;
}

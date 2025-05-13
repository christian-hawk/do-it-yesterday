import { IsNotEmpty } from 'class-validator';

export class VerifyEmailRequestDto {
    @IsNotEmpty()
    token: string;
}

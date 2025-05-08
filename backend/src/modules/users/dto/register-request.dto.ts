import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { RegisterPayload } from '../interfaces';

export class RegisterRequestDto implements RegisterPayload {
    @ApiProperty({
        example: 'newuser@example.com',
        description: 'User email for registration',
        required: true,
    })
    @IsNotEmpty()
    @IsEmail()
    @Transform(({ value }: { value: string }) => value.toLowerCase())
    email: string;

    @ApiProperty({
        example: 'SecureP@ss1',
        description: 'User password (8-100 characters)',
        minLength: 8,
        maxLength: 100,
        required: true,
    })
    @IsNotEmpty()
    @IsString()
    @MinLength(8, { message: 'Password must be at least 8 characters long' })
    @MaxLength(100, { message: 'Password must be at most 100 characters long' })
    password: string;
}

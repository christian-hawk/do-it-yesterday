import { IsNotEmpty, IsString, IsOptional, IsEmail, MaxLength } from 'class-validator';

export class CreateContactDto {
    @IsNotEmpty()
    @IsString()
    @MaxLength(255)
    fullName: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    positionTitle?: string;

    @IsOptional()
    @IsEmail()
    @MaxLength(255)
    email?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    phone?: string;
} 
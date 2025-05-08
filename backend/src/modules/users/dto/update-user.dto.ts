import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional } from 'class-validator';
import { UserStatus } from '../enums';

export class UpdateUserDto {
    @ApiProperty({ required: false })
    @IsEmail()
    @IsOptional()
    email?: string;

    @ApiProperty({ required: false, enum: UserStatus })
    @IsEnum(UserStatus)
    @IsOptional()
    status?: UserStatus;

    @ApiProperty({ required: false })
    @IsOptional()
    password?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    passwordResetToken?: string | null;

    @ApiProperty({ required: false })
    @IsOptional()
    passwordResetExpires?: string | null;
}

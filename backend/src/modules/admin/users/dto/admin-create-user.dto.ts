import { IsEmail, IsOptional, IsEnum, IsNotEmpty, IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UserRole, UserStatus } from '@qc/modules/users';
import { Transform } from 'class-transformer';

export class AdminCreateUserDto {
    @ApiProperty({
        required: false,
        example: 'user@example.com',
        description: 'User email address',
    })
    @IsNotEmpty()
    @IsEmail()
    @Transform(({ value }: { value: string }) => value.toLowerCase())
    email?: string;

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

    @ApiProperty({
        required: false,
        enum: UserStatus,
        example: UserStatus.ACTIVE,
        description: 'User account status',
    })
    @IsEnum(UserStatus)
    @IsNotEmpty()
    status?: UserStatus;

    @ApiProperty({
        required: false,
        enum: UserRole,
        example: UserRole.USER,
        description: 'User role',
    })
    @IsEnum(UserRole)
    @IsNotEmpty()
    role?: UserRole;
}

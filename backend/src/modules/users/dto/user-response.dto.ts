import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { UserRole, UserStatus } from '../enums';
import { UserBasicInfo } from '../interfaces';

export class UserResponseDto implements UserBasicInfo {
    @Expose()
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
    id: string;

    @Expose()
    @ApiProperty({ example: 'user@example.com' })
    email: string;

    @Expose()
    @ApiProperty({ enum: UserRole, example: UserRole.USER })
    role: UserRole;

    @Expose()
    @ApiProperty({ enum: UserStatus, example: UserStatus.ACTIVE })
    status: UserStatus;

    @Expose()
    @ApiProperty()
    createdAt: Date;

    @Expose()
    @ApiProperty()
    updatedAt: Date;
}

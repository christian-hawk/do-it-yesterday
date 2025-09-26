import { ApiProperty } from '@nestjs/swagger';
import { UserBasicInfo } from '@qc/modules/users';
import { UserRole, UserStatus } from '@qc/shared/enums';

export class AdminUserResponseDto implements UserBasicInfo {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
    id: string;

    @ApiProperty({ example: 'user@example.com' })
    email: string;

    @ApiProperty({ enum: UserRole, example: UserRole.AUDITOR })
    role: UserRole;

    @ApiProperty({ enum: UserStatus, example: UserStatus.ACTIVE })
    status: UserStatus;

    @ApiProperty()
    createdAt: Date;

    @ApiProperty()
    updatedAt: Date;
}

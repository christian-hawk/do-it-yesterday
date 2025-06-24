import { Expose } from 'class-transformer';
import { UserRole, UserStatus } from '../../enums';

export class UserResponseDto {
    @Expose()
    id: string;

    @Expose()
    email: string;

    @Expose()
    role: UserRole;

    @Expose()
    status: UserStatus;

    @Expose()
    createdAt: Date;

    @Expose()
    updatedAt: Date;
}

import { UserRole, UserStatus } from '@qc/shared/enums';
import { ClientInformationRecordEntity } from '@qc/modules/client-information-records/entities';

export interface User {
    id: string;
    email: string;
    firstName?: string | null;
    lastName?: string | null;
    status: UserStatus;
    role: UserRole;
    password?: string;
    failedLoginAttempts?: number;
    hashedRefreshToken?: string | null;
    passwordResetToken?: string | null;
    verificationToken?: string | null;
    passwordChangedAt?: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
    accessibleClients?: ClientInformationRecordEntity[];
}

export type UserBasicInfo = Pick<User, 'id' | 'email' | 'firstName' | 'lastName' | 'role' | 'status'>;
export type UserWithAuthFields = UserBasicInfo &
    Pick<User, 'password' | 'failedLoginAttempts'> & {
        comparePassword(attempt: string): Promise<boolean>;
    };
export type UserWithRefreshTokenFields = UserBasicInfo & Pick<User, 'hashedRefreshToken'>;
export type UserWithResetTokenFields = UserBasicInfo & Pick<User, 'passwordResetToken'>;
export type UserForJwtValidation = UserBasicInfo & Pick<User, 'passwordChangedAt'>;

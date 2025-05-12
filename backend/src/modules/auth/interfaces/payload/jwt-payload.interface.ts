import { UserRole } from '@qc/modules/users';

export interface JwtPayload {
    sub: string;
    email: string;
    role: UserRole;
}

import { UserRole } from '@qc/shared/enums';

export interface JwtPayload {
    sub: string;
    email: string;
    role: UserRole;
    rememberMe?: boolean;
    iat?: number; // Issued at timestamp (automatically added by JWT)
}

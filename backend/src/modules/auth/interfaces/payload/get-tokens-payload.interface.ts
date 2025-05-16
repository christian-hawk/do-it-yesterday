import { UserRole } from '@qc/shared/enums';

export interface GetTokensPayload {
    userId: string;
    email: string;
    role: UserRole;
    rememberMe?: boolean;
}

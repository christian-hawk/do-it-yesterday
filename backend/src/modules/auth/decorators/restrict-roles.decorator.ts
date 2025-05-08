import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@qc/modules/users';

export const ROLES_KEY = 'roles';
export const RestrictRoles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

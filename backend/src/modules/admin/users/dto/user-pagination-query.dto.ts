import { IsEnum, IsOptional } from 'class-validator';
import { UserRole } from '@qc/shared/enums';

export class UserPaginationQueryDto {
    @IsOptional()
    page?: number = 1;

    @IsOptional()
    limit?: number = 10;

    @IsOptional()
    search?: string;

    @IsOptional()
    @IsEnum(UserRole)
    role?: UserRole;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { UserRole } from '@qc/shared/enums';

export class AssignRoleDto {
    @ApiProperty({
        description: 'The role to assign to the user',
        enum: UserRole,
        example: UserRole.QC_OFFICER,
    })
    @IsEnum(UserRole, { message: 'Role must be a valid UserRole enum value' })
    @IsNotEmpty({ message: 'Role is required' })
    role: UserRole;
}

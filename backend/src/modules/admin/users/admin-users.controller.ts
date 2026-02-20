import {
    Controller,
    Delete,
    Get,
    Param,
    Query,
    UseGuards,
    HttpCode,
    HttpStatus,
    ParseUUIDPipe,
    Put,
    Body,
    Post,
} from '@nestjs/common';
import { GetCurrentUser, JWTAuthGuard } from '@qc/modules/auth';
import { CheckAbilities, CaslAction, CaslAbilityGuard } from '@qc/modules/casl';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiQuery } from '@nestjs/swagger';
import { UserSubjects, UserBasicInfo } from '@qc/modules/users';
import { Audited } from '../../audit/decorators';
import { AuditAction } from '../../audit/enums';
import { AdminUsersService } from './admin-users.service';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';
import { AdminUpdateUserDto, AssignRoleDto, UserPaginationQueryDto } from './dto';
import { UserResponseDto } from '@qc/shared/dto/backend';

@ApiTags('Admin - Users')
@Controller('admin/users')
@UseGuards(JWTAuthGuard, CaslAbilityGuard)
@ApiBearerAuth()
export class AdminUsersController {
    constructor(private readonly adminUsersService: AdminUsersService) {}

    @Get()
    @CheckAbilities({ action: CaslAction.Read, subject: UserSubjects.USERS_LIST })
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all users with pagination and filtering [Admin]' })
    @ApiQuery({ name: 'page', required: false, description: 'Page number (default: 1)', example: 1 })
    @ApiQuery({ name: 'limit', required: false, description: 'Items per page (default: 10, max: 100)', example: 10 })
    @ApiQuery({ name: 'search', required: false, description: 'Search term for email or role', example: 'admin' })
    @ApiQuery({
        name: 'role',
        required: false,
        description: 'Filter by user role',
        enum: ['System Administrator', 'Quality Control Officer', 'Auditor'],
    })
    @ApiPaginatedResponse(UserResponseDto, {
        description: 'List of users with pagination',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 403, description: 'Forbidden - Requires admin role.' })
    async getUsers(@Query() paginationQuery: UserPaginationQueryDto): Promise<PaginatedResult<UserResponseDto>> {
        const data = await this.adminUsersService.getUsersWithPagination(paginationQuery);
        return {
            ...data,
            items: data.items.map((user) => plainToInstance(UserResponseDto, user)),
        };
    }

    @Get(':id')
    @CheckAbilities({ action: CaslAction.Read, subject: UserSubjects.USER_DETAILS })
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get user details [Admin]' })
    @ApiParam({
        name: 'id',
        description: 'User ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResourceResponse(UserResponseDto, {
        description: 'User details.',
    })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 403, description: 'Forbidden - Requires admin role.' })
    @ApiResponse({ status: 404, description: 'User not found.' })
    async getUserDetails(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        userId: string,
        @GetCurrentUser() currentUser: UserBasicInfo,
    ): Promise<UserResponseDto> {
        const data = await this.adminUsersService.getUserDetailsForAdmin(userId, currentUser);
        return plainToInstance(UserResponseDto, data);
    }

    @Audited({
        action: AuditAction.ADMIN_USER_UPDATED,
        subjectType: 'user',
        subjectIdParam: 'id',
        includeRequestBody: true,
    })
    @Put(':id')
    @CheckAbilities({ action: CaslAction.Update, subject: UserSubjects.USER_DETAILS })
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update user details [Admin]' })
    @ApiParam({
        name: 'id',
        description: 'User ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 200, description: 'User updated successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format or data.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 403, description: 'Forbidden - Requires admin role.' })
    @ApiResponse({ status: 404, description: 'User not found.' })
    async updateUser(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        userId: string,
        @Body() updateUserDto: AdminUpdateUserDto,
        @GetCurrentUser() currentUser: UserBasicInfo,
    ): Promise<{ message: string }> {
        return this.adminUsersService.updateUserDetails(userId, updateUserDto, currentUser);
    }

    @Audited({
        action: AuditAction.ADMIN_USER_UPDATED,
        subjectType: 'user',
        subjectIdParam: 'id',
        includeRequestBody: false,
    })
    @Delete(':id')
    @CheckAbilities({ action: CaslAction.Delete, subject: UserSubjects.USER_DETAILS })
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Soft delete user [Admin]' })
    @ApiParam({
        name: 'id',
        description: 'User ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 200, description: 'User deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 403, description: 'Forbidden - Requires admin role.' })
    @ApiResponse({ status: 404, description: 'User not found.' })
    async deleteUser(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        userId: string,
    ): Promise<{ message: string }> {
        return this.adminUsersService.deleteUserByAdmin(userId);
    }

    @Audited({
        action: AuditAction.ADMIN_ROLE_ASSIGNED,
        subjectType: 'user',
        subjectIdParam: 'id',
        includeRequestBody: true,
    })
    @Put(':id/role')
    @CheckAbilities({ action: CaslAction.Update, subject: UserSubjects.USER_DETAILS })
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Assign role to user [Admin]' })
    @ApiParam({
        name: 'id',
        description: 'User ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 200, description: 'Role assigned successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format or role.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 403, description: 'Forbidden - Requires admin role.' })
    @ApiResponse({ status: 404, description: 'User not found.' })
    async assignUserRole(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        userId: string,
        @Body() assignRoleDto: AssignRoleDto,
        @GetCurrentUser() currentUser: UserBasicInfo,
    ): Promise<{ message: string }> {
        return this.adminUsersService.assignUserRole(userId, assignRoleDto, currentUser);
    }

    @Audited({
        action: AuditAction.ACCOUNT_DEACTIVATED,
        subjectType: 'user',
        subjectIdParam: 'id',
        includeRequestBody: false,
    })
    @Post(':id/block')
    @CheckAbilities({ action: CaslAction.Update, subject: UserSubjects.USER_DETAILS })
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Block user [Admin]' })
    @ApiParam({
        name: 'id',
        description: 'User ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 200, description: 'User blocked successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 403, description: 'Forbidden - Requires admin role.' })
    @ApiResponse({ status: 404, description: 'User not found.' })
    async blockUser(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        userId: string,
        @GetCurrentUser() currentUser: UserBasicInfo,
    ): Promise<{ message: string }> {
        return this.adminUsersService.blockUser(userId, currentUser);
    }

    @Audited({
        action: AuditAction.ACCOUNT_ACTIVATED,
        subjectType: 'user',
        subjectIdParam: 'id',
        includeRequestBody: false,
    })
    @Post(':id/unblock')
    @CheckAbilities({ action: CaslAction.Update, subject: UserSubjects.USER_DETAILS })
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Unblock user [Admin]' })
    @ApiParam({
        name: 'id',
        description: 'User ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 200, description: 'User unblocked successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 403, description: 'Forbidden - Requires admin role.' })
    @ApiResponse({ status: 404, description: 'User not found.' })
    async unblockUser(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        userId: string,
        @GetCurrentUser() currentUser: UserBasicInfo,
    ): Promise<{ message: string }> {
        return this.adminUsersService.unblockUser(userId, currentUser);
    }

    @Audited({
        action: AuditAction.ADMIN_USER_MFA_DISABLED,
        subjectType: 'user',
        subjectIdParam: 'id',
        includeRequestBody: false,
    })
    @Post(':id/reset-mfa')
    @CheckAbilities({ action: CaslAction.Update, subject: UserSubjects.USER_DETAILS })
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Reset MFA for user [Admin]' })
    @ApiParam({
        name: 'id',
        description: 'User ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 200, description: 'MFA reset successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 403, description: 'Forbidden - Requires admin role.' })
    @ApiResponse({ status: 404, description: 'User not found.' })
    async resetUserMfa(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        userId: string,
        @GetCurrentUser() currentUser: UserBasicInfo,
    ): Promise<{ message: string; deletedCount: number }> {
        return this.adminUsersService.resetUserMfa(userId, currentUser);
    }
}

import {
    Controller,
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
import { AdminUsersService } from './admin-users.service';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';
import { AssignRoleDto, UserPaginationQueryDto } from './dto';
import { UserResponseDto } from '@qc/shared/dto/backend';
import { UserRole } from '@qc/shared/enums';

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
        enum: ['SYSTEM_ADMIN', 'QC_OFFICER', 'DISPOSITION_CONSULTANT', 'AUDITOR'],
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
}

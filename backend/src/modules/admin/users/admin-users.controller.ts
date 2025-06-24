import { Controller, Get, Param, Query, UseGuards, HttpCode, HttpStatus, ParseUUIDPipe } from '@nestjs/common';
import { GetCurrentUser, JWTAuthGuard } from '@qc/modules/auth';
import { CheckAbilities, CaslAction, CaslAbilityGuard } from '@qc/modules/casl';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { UserSubjects, UserBasicInfo } from '@qc/modules/users';
import { AdminUsersService } from './admin-users.service';
import { PaginationQueryDto, UserResponseDto } from '@qc/shared/dto/backend';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Admin - Users')
@Controller('admin/users')
@UseGuards(JWTAuthGuard, CaslAbilityGuard)
@ApiBearerAuth()
export class AdminUsersController {
    constructor(private readonly adminUsersService: AdminUsersService) {}

    @Get()
    @CheckAbilities({ action: CaslAction.Read, subject: UserSubjects.USERS_LIST })
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all users with pagination [Admin]' })
    @ApiPaginatedResponse(UserResponseDto, {
        description: 'List of users with pagination',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 403, description: 'Forbidden - Requires admin role.' })
    async getUsers(@Query() paginationQuery: PaginationQueryDto): Promise<PaginatedResult<UserResponseDto>> {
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
}

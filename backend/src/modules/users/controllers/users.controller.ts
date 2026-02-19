import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put, UseGuards, Req, Query, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags, ApiQuery } from '@nestjs/swagger';
import { GetCurrentUser, JWTAuthGuard, Public } from '@qc/modules/auth';
import { CheckAbilities, CaslAction, CaslAbilityGuard } from '@qc/modules/casl';
import { ApiResourceResponse } from '@qc/modules/common';
import { UserResponseDto } from '@qc/shared/dto/backend';
import { AdminRegisterRequestDto } from '../dto/admin-register-request.dto';
import { plainToInstance } from 'class-transformer';
import { Request } from 'express';
import { UserBasicInfo } from '../interfaces';
import { UserSubjects } from '../enums';
import { UserService } from '../services';
import { PasswordService } from '@qc/modules/auth';
import { UserRole } from '@qc/shared/enums';

@ApiTags('Users')
@Controller('users')
export class UsersController {
    constructor(
        private readonly userService: UserService,
        private readonly passwordService: PasswordService,
    ) {}

    @UseGuards(JWTAuthGuard, CaslAbilityGuard)
    @CheckAbilities({ action: CaslAction.Create, subject: UserSubjects.USERS_LIST })
    @ApiBearerAuth()
    @Post('register')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Register a new user (System Admin only)' })
    @ApiBody({ type: AdminRegisterRequestDto })
    @ApiResponse({ status: 201, description: 'User successfully registered. Password reset email sent.' })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 403, description: 'Forbidden - Requires System Admin role.' })
    @ApiResponse({ status: 409, description: 'Conflict (email already exists).' })
    async register(
        @Body() { email, firstName, lastName }: AdminRegisterRequestDto,
        @Req() req: Request & { user?: UserBasicInfo },
        @GetCurrentUser() currentUser: UserBasicInfo,
    ): Promise<{ message: string; user: UserResponseDto }> {
        // Generate a temporary password
        const tempPassword = this.passwordService.generateTemporaryPassword();

        // Register user with temporary password and activate immediately (admin-created users)
        const user = await this.userService.registerAdminUser(
            { email, password: tempPassword, firstName, lastName },
            req,
            currentUser.id,
        );

        // Send password setup email (like password reset but for initial setup)
        await this.passwordService.remindPassword({ email });

        return {
            message: 'User created successfully. Password setup email sent to user.',
            user: plainToInstance(UserResponseDto, user, {
                excludeExtraneousValues: true,
            }),
        };
    }

    @Public()
    @Get('register/verify-email/:token')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Activate user account' })
    @ApiResponse({ status: 204, description: 'Account activated successfully.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid or expired token).' })
    async verifyEmail(@Param('token') token: string): Promise<void> {
        await this.userService.verify(token);
    }

    @Get('me')
    @UseGuards(JWTAuthGuard)
    @ApiBearerAuth()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get current user profile' })
    @ApiResourceResponse(UserResponseDto, {
        description: 'User details.',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    async getMe(@GetCurrentUser() user: UserBasicInfo): Promise<UserResponseDto> {
        // Fetch full user from database to include all fields (firstName, lastName, etc.)
        const fullUser = await this.userService.findById(user.id);
        return plainToInstance(UserResponseDto, fullUser, {
            excludeExtraneousValues: true,
        });
    }

    @Put('me')
    @UseGuards(JWTAuthGuard)
    @ApiBearerAuth()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update current user profile' })
    @ApiResourceResponse(UserResponseDto, {
        description: 'Updated user profile.',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    async updateMe(
        @GetCurrentUser() user: UserBasicInfo,
        @Body() body: { firstName?: string; lastName?: string },
        @Req() req: Request,
    ): Promise<UserResponseDto> {
        const updatedUser = await this.userService.updateUserProfile(user.id, {
            firstName: body.firstName,
            lastName: body.lastName,
        }, req);
        return plainToInstance(UserResponseDto, updatedUser, {
            excludeExtraneousValues: true,
        });
    }

    @UseGuards(JWTAuthGuard)
    @ApiBearerAuth()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get active users with access to a specific client' })
    @ApiQuery({ name: 'clientId', required: true, type: 'string', format: 'uuid' })
    @Get('by-client/:clientId')
    async getUsersByClient(@Param('clientId', ParseUUIDPipe) clientId: string) {
        return this.userService.findActiveByClientAccess(clientId);
    }

    @UseGuards(JWTAuthGuard, CaslAbilityGuard)
    @ApiBearerAuth()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'List users (optionally filter by role)' })
    @Get()
    async listUsers(@Query('role') role?: string) {
        // If a role filter is provided, find users with that role
        if (role) {
            // Check if the role is a valid UserRole enum value
            const validRole = Object.values(UserRole).find((r) => r === role);
            if (validRole) {
                const users = await this.userService.findByRole(validRole);
                return users;
            }
            // If role doesn't match any valid role, return empty array
            return [];
        }
        // No role filter - return all active users (exclude blocked)
        const users = await this.userService.findAllActive();
        return users;
    }
}

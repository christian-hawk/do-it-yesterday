import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetCurrentUser, JWTAuthGuard, Public } from '@qc/modules/auth';
import { CheckAbilities, CaslAction, CaslAbilityGuard } from '@qc/modules/casl';
import { ApiResourceResponse } from '@qc/modules/common';
import { ResendVerificationRequestDto, UserResponseDto } from '@qc/shared/dto/backend';
import { AdminRegisterRequestDto } from '../dto/admin-register-request.dto';
import { plainToInstance } from 'class-transformer';
import { UserBasicInfo } from '../interfaces';
import { UserSubjects } from '../enums';
import { UserService } from '../services';
import { PasswordService } from '@qc/modules/auth';
import * as crypto from 'crypto';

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
    async register(@Body() { email }: AdminRegisterRequestDto): Promise<{ message: string; user: UserResponseDto }> {
        // Generate a temporary password
        const tempPassword = this.generateTemporaryPassword();

        // Register user with temporary password and activate immediately (admin-created users)
        const user = await this.userService.registerAdminUser({ email, password: tempPassword });

        // Send password setup email (like password reset but for initial setup)
        await this.passwordService.remindPassword({ email });

        return {
            message: 'User created successfully. Password setup email sent to user.',
            user: plainToInstance(UserResponseDto, user, {
                excludeExtraneousValues: true,
            }),
        };
    }

    private generateTemporaryPassword(): string {
        // Generate a cryptographically secure temporary password
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
        const randomBytes = crypto.randomBytes(16);
        let password = '';
        for (let i = 0; i < 16; i++) {
            password += chars[randomBytes[i] % chars.length];
        }
        return password;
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

    @Public()
    @Post('register/resend-verification')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Resend verification email' })
    @ApiBody({ type: ResendVerificationRequestDto })
    @ApiResponse({ status: 204, description: 'If pending account exists, verification email sent.' })
    async resendVerification(@Body() { email }: ResendVerificationRequestDto): Promise<void> {
        await this.userService.resendVerification({ email });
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
    getMe(@GetCurrentUser() user: UserBasicInfo): UserBasicInfo {
        return plainToInstance(UserResponseDto, user, {
            excludeExtraneousValues: true,
        });
    }
}

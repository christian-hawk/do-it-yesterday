import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetCurrentUser, JWTAuthGuard, Public } from '@qc/modules/auth';
import { ApiResourceResponse } from '@qc/modules/common';
import { RegisterRequestDto, ResendVerificationRequestDto, UserResponseDto } from '@qc/shared/dto/backend';
import { plainToInstance } from 'class-transformer';
import { UserBasicInfo } from '../interfaces';
import { UserService } from '../services';

@ApiTags('Users')
@Controller('users')
export class UsersController {
    constructor(private readonly userService: UserService) {}

    @Public()
    @Post('register')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Register a new user' })
    @ApiBody({ type: RegisterRequestDto })
    @ApiResponse({ status: 201, description: 'User successfully registered. Email verification required.' })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 409, description: 'Conflict (email already exists).' })
    async register(@Body() { email, password }: RegisterRequestDto): Promise<UserResponseDto> {
        return plainToInstance(UserResponseDto, await this.userService.register({ email, password }), {
            excludeExtraneousValues: true,
        });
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

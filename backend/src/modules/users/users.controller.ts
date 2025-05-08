import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetCurrentUser, JwtAuthGuard, Public } from '@qc/modules/auth';
import { ApiResourceResponse } from '@qc/modules/common';
import { plainToInstance } from 'class-transformer';
import { RegisterRequestDto, ResendVerificationRequestDto, UserResponseDto, VerifyEmailRequestDto } from './dto';
import { UserBasicInfo } from './interfaces';
import { UsersService } from './users.service';

@ApiTags('Users')
@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Public()
    @Post('register')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Register a new user' })
    @ApiBody({ type: RegisterRequestDto })
    @ApiResponse({ status: 201, description: 'User successfully registered. Email verification required.' })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 409, description: 'Conflict (email already exists).' })
    async register(@Body() { email, password }: RegisterRequestDto): Promise<UserResponseDto> {
        return plainToInstance(UserResponseDto, await this.usersService.register({ email, password }), {
            excludeExtraneousValues: true,
        });
    }

    @Public()
    @Get('register/verify-email/:token')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Activate user account' })
    @ApiBody({ type: VerifyEmailRequestDto })
    @ApiResponse({ status: 204, description: 'Account activated successfully.' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid or expired token).' })
    async verifyEmail(@Param('token') { token }: VerifyEmailRequestDto): Promise<void> {
        await this.usersService.verify(token);
    }

    @Public()
    @Post('register/resend-verification')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Resend verification email' })
    @ApiBody({ type: ResendVerificationRequestDto })
    @ApiResponse({ status: 204, description: 'If pending account exists, verification email sent.' })
    async resendVerification(@Body() { email }: ResendVerificationRequestDto): Promise<void> {
        await this.usersService.resendVerification({ email });
    }

    @Get('me')
    @UseGuards(JwtAuthGuard)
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

import {
    BadRequestException,
    forwardRef,
    Inject,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JWTService } from '@qc/modules/common';
import { User, UserBasicInfo, UserService } from '@qc/modules/users';
import { UserStatus } from '@qc/shared/enums';
import { Request } from 'express';
import { ConfigKey } from 'src/core/enums';
import {
    AuthChallengeTokenPayload,
    AuthTokens,
    ChallengeOutput,
    LoginCompletePayload,
    LoginOutput,
    PasswordResetPayload,
    RefreshTokenPayload,
} from '../interfaces';
import { AuthLogService } from './auth-log.service';
import { TokenService } from './token.service';
import { ChallengeService } from './challenge.service';
import { EventsService } from '@qc/modules/events/events.service';
import { PasswordMigrationFailureEvent, PasswordMigrationSuccessEvent } from '../interfaces/password-migration-event.interface';

@Injectable()
export class AuthService {
    constructor(
        @Inject(forwardRef(() => UserService))
        private readonly userService: UserService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
        private readonly authLogService: AuthLogService,
        private readonly tokenService: TokenService,
        private readonly challengeService: ChallengeService,
        private readonly eventsService: EventsService,
    ) {}

    /**
     * Validates a user based on email and password.
     * Checks account status, compares password, and manages failed login attempts.
     *
     * @param email - User's email address
     * @param password - User's password in plain text
     * @param req - Express request object containing HTTP request information
     * @returns Promise containing partial user data or null if validation failed
     * @throws {UnauthorizedException} When account is blocked, inactive, or failed login limit is reached
     */
    public async validateUser(email: string, password: string, req: Request): Promise<Partial<User> | null> {
        const user = await this.userService.findForAuthentication({ email });
        if (!user) {
            return null;
        }
        if (user.status === UserStatus.BLOCKED) {
            throw new UnauthorizedException('Account has been blocked. Please contact support.');
        }
        if (user.status === UserStatus.PENDING) {
            throw new UnauthorizedException(
                'Account not activated. Please check your email for verification instructions.',
            );
        }
        const isPasswordValid = await user.comparePassword(password);
        if (!isPasswordValid) {
            await this.authLogService.logFailedLogin(user.id, user.email, req);
            const failedAttempts = await this.userService.incrementFailedLoginAttempts(user.id);
            if (failedAttempts >= this.configService.get<number>(ConfigKey.MAX_FAILED_LOGIN_ATTEMPTS, 10)) {
                await this.userService.blockUserAccount(user.id);
                throw new UnauthorizedException(
                    'Account has been blocked due to too many failed login attempts. Please contact support.',
                );
            }
            return null;
        }

        // Handle gradual password migration from bcrypt to Argon2id
        if (
            user.password?.startsWith('$2a$') ||
            user.password?.startsWith('$2b$') ||
            user.password?.startsWith('$2y$')
        ) {
            try {
                // Migrate the password to Argon2id
                await this.userService.migratePasswordToArgon2id(user.id, password);
                
                // Log successful migration
                console.log(`✅ Migrated user ${user.email} password to Argon2id`);
                
                // Emit success event for monitoring
                const successEvent: PasswordMigrationSuccessEvent = {
                    userId: user.id,
                    userEmail: user.email,
                    migrationContext: {
                        timestamp: new Date().toISOString(),
                        userAgent: req.headers['user-agent'],
                        ipAddress: req.ip,
                    },
                };
                this.eventsService.sendEvent({
                    data: { type: 'PASSWORD_MIGRATION_SUCCESS', ...successEvent },
                });
            } catch (error) {
                // Enhanced error logging with structured data
                console.error(`Failed to migrate password for user ${user.email}:`, {
                    userId: user.id,
                    userEmail: user.email,
                    error: error.message,
                    stack: error.stack,
                });
                
                // Log migration failure for monitoring and alerting
                await this.authLogService.logPasswordMigrationFailure(user.id, req, error as Error);
                
                // Emit failure event for real-time monitoring
                const failureEvent: PasswordMigrationFailureEvent = {
                    userId: user.id,
                    userEmail: user.email,
                    error: {
                        message: (error as Error).message,
                        name: (error as Error).name,
                        stack: (error as Error).stack,
                    },
                    migrationContext: {
                        timestamp: new Date().toISOString(),
                        userAgent: req.headers['user-agent'],
                        ipAddress: req.ip,
                    },
                };
                this.eventsService.sendEvent({
                    data: { type: 'PASSWORD_MIGRATION_FAILURE', ...failureEvent },
                });
                
                // Continue with login even if migration fails
            }
        }

        await this.userService.resetFailedLoginAttempts(user.id);
        return user;
    }

    /**
     * Initiates the user login process.
     * Validates user data and triggers the challenge system (MFA, device verification, etc.).
     *
     * @param user - Basic user information (id, email, role, status)
     * @param req - Express request object
     * @param rememberMe - Optional parameter indicating whether the user wants to be remembered
     * @returns Promise containing login result - tokens or challenge to complete
     * @throws {BadRequestException} When user object is invalid
     * @throws {UnauthorizedException} When account is not in valid state for login
     */
    public async login(user: UserBasicInfo, req: Request, rememberMe?: boolean): Promise<LoginOutput> {
        if (!user || !user.id || !user.email || !user.role) {
            throw new BadRequestException('Invalid user object provided for login.');
        }
        if (user.status !== UserStatus.ACTIVE) {
            throw new UnauthorizedException('Account not in valid state for login.');
        }

        const challengeResult = await this.challengeService.processNextChallenge({
            userId: user.id,
            token: null,
            rememberMe,
            req,
        });

        if (!challengeResult.challenge) {
            return await this.loginComplete({
                userId: user.id,
                token: challengeResult.authChallengeToken,
            });
        }

        return challengeResult;
    }

    /**
     * Completes the login process after successfully passing all required challenges.
     * Verifies challenge token and generates final access tokens.
     *
     * @param params - Object containing user ID and challenge token
     * @param params.userId - User identifier
     * @param params.token - Token confirming completion of all required challenges
     * @returns Promise containing access tokens (access token and refresh token)
     * @throws {NotFoundException} When user is not found
     * @throws {UnauthorizedException} When token is invalid, expired, or challenges are incomplete
     */
    public async loginComplete({ userId, token }: LoginCompletePayload): Promise<LoginOutput> {
        const user = await this.userService.findById(userId);
        if (!user) throw new NotFoundException('User not found');

        let incomingPayload: AuthChallengeTokenPayload;
        try {
            incomingPayload = await this.jwtService.verifyAsync(token);
        } catch {
            throw new UnauthorizedException('Invalid or expired challenge token.');
        }

        const { mfaRequired, mfaVerified, deviceVerified, passwordChangeRequired } = incomingPayload || {};
        if (!incomingPayload || (mfaRequired && (!mfaVerified || !deviceVerified)) || passwordChangeRequired) {
            throw new UnauthorizedException('Incomplete challenges.');
        }

        const tokens = await this.tokenService.getTokens({
            userId,
            email: user.email,
            role: user.role,
            rememberMe: incomingPayload.rememberMe,
        });
        await this.tokenService.updateUserRefreshToken(userId, tokens.refreshToken);
        return { ...tokens };
    }

    /**
     * Logs out a user by removing their refresh token.
     *
     * @param userId - Identifier of the user to log out
     * @returns Promise containing boolean value confirming successful logout
     */
    public async logout(userId: string): Promise<boolean> {
        await this.tokenService.clearRefreshToken(userId);
        return true;
    }

    /**
     * Refreshes access tokens based on a valid refresh token.
     *
     * @param params - Object containing refresh token
     * @param params.refreshToken - Refresh token used to generate new tokens
     * @returns Promise containing new access tokens (access token and refresh token)
     * @throws {UnauthorizedException} When refresh token is invalid or expired
     */
    public async refreshTokens({ refreshToken }: RefreshTokenPayload): Promise<AuthTokens> {
        return this.tokenService.refreshTokens({ refreshToken });
    }

    /**
     * Initiates the password reset process based on a reset token.
     * Verifies the token and triggers challenges required for password change.
     *
     * @param params - Object containing reset token and HTTP request
     * @param params.token - Password reset token received by the user
     * @param params.req - Express request object
     * @returns Promise containing challenge to complete for password reset
     * @throws {BadRequestException} When password reset token is invalid
     * @throws {UnauthorizedException} When password cannot be reset due to verification error
     */
    public async resetPassword({ token, req }: PasswordResetPayload): Promise<ChallengeOutput> {
        try {
            // First validate JWT token expiration and structure
            const decodedToken = await this.jwtService.verifyAsync<{ sub: string; email: string; purpose: string }>(
                token,
            );

            // Verify the token purpose is for password reset
            if (decodedToken.purpose !== 'password-reset') {
                throw new BadRequestException('Invalid token purpose');
            }

            const user = await this.userService.findForPasswordReset(token);
            if (!user || user.passwordResetToken !== token) {
                throw new BadRequestException('Invalid or expired password reset token');
            }

            // Verify the token belongs to the user
            if (decodedToken.sub !== user.id) {
                throw new BadRequestException('Token does not match user');
            }

            return this.challengeService.processNextChallenge({
                userId: user.id,
                token: null,
                rememberMe: false,
                passwordChangeRequired: true,
                req,
            });
        } catch (error) {
            console.error('Could not reset password', error);
            if (error instanceof BadRequestException) {
                throw error;
            }
            throw new UnauthorizedException('Could not reset password');
        }
    }
}

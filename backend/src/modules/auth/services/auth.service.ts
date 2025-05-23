import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthPasswordResetInitiatedEvent } from '@qc/modules/auth/events';
import { JWTService } from '@qc/modules/common';
import { EventsService } from '@qc/modules/events/events.service';

import { User, UserBasicInfo, UserService } from '@qc/modules/users';
import { UserStatus } from '@qc/shared/enums';
import * as bcrypt from 'bcrypt';
import { Request } from 'express';
import { ConfigKey } from 'src/core/enums';
import {
    AuthChallengeTokenPayload,
    AuthTokens,
    GetTokensPayload,
    JwtPayload,
    LoginCompletePayload,
    LoginOutput,
    PasswordChangePayload,
    PasswordRemindPayload,
    PasswordResetPayload,
    RefreshTokenPayload,
} from '../interfaces';
import { PasswordPolicyService } from './password-policy.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuthLoginInitiatedEvent } from '../events/auth-login-initiated.event';
import { AuthLogService } from './auth-log.service';

@Injectable()
export class AuthService {
    constructor(
        private readonly usersService: UserService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
        private readonly passwordPolicyService: PasswordPolicyService,
        private readonly eventEmitter: EventEmitter2,
        private readonly authLogService: AuthLogService,
        private readonly eventsService: EventsService,
    ) {}

    private async updateRefreshTokenHash(userId: string, refreshToken: string): Promise<void> {
        const saltRounds = this.configService.get<number>(ConfigKey.SALT_ROUNDS, 10);
        const hashedRefreshToken = await bcrypt.hash(refreshToken, saltRounds);
        await this.usersService.saveRefreshToken(userId, hashedRefreshToken);
    }

    public async validateUser(email: string, password: string, req: Request): Promise<Partial<User> | null> {
        const user = await this.usersService.findForAuthentication({ email });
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
            await this.authLogService.logFailedLogin(user.id, req);
            const failedAttempts = await this.usersService.incrementFailedLoginAttempts(user.id);
            if (failedAttempts >= this.configService.get<number>(ConfigKey.MAX_FAILED_LOGIN_ATTEMPTS, 10)) {
                await this.usersService.blockUserAccount(user.id);
                throw new UnauthorizedException(
                    'Account has been blocked due to too many failed login attempts. Please contact support.',
                );
            }
            return null;
        }

        await this.usersService.resetFailedLoginAttempts(user.id);
        return user;
    }

    public async login(user: UserBasicInfo, req: Request, rememberMe?: boolean): Promise<LoginOutput> {
        if (!user || !user.id || !user.email || !user.role) {
            throw new BadRequestException('Invalid user object provided for login.');
        }
        if (user.status !== UserStatus.ACTIVE) {
            throw new UnauthorizedException('Account not in valid state for login.');
        }

        return new Promise<LoginOutput>((resolve, reject) => {
            this.eventEmitter.emit(
                'auth.login.initiated',
                new AuthLoginInitiatedEvent(user, req, !!rememberMe, resolve, reject),
            );
        });
    }

    /**
     * Complete login after challenges.
     */
    public async loginComplete({ userId, token }: LoginCompletePayload): Promise<LoginOutput> {
        const user = await this.usersService.findById(userId);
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

        const tokens = await this.getTokens({
            userId,
            email: user.email,
            role: user.role,
            rememberMe: incomingPayload.rememberMe,
        });
        await this.updateRefreshTokenHash(userId, tokens.refreshToken);
        return { ...tokens };
    }

    public async logout(userId: string): Promise<boolean> {
        await this.usersService.saveRefreshToken(userId, null);
        return true;
    }

    public async refreshTokens({ refreshToken }: RefreshTokenPayload): Promise<AuthTokens> {
        try {
            const payload: JwtPayload = await this.jwtService.verifyAsync(refreshToken);
            const user = await this.usersService.findForTokenRefresh(payload.sub);
            if (!user || !user.hashedRefreshToken) {
                throw new ForbiddenException('Access Denied');
            }
            if (user.status !== UserStatus.ACTIVE) {
                throw new ForbiddenException('User account is not active');
            }
            const rtMatches = await bcrypt.compare(refreshToken, user.hashedRefreshToken);
            if (!rtMatches) {
                throw new ForbiddenException('Access Denied - Invalid token');
            }
            const tokens = await this.getTokens({
                userId: user.id,
                email: user.email,
                role: user.role,
                rememberMe: payload.rememberMe,
            });
            await this.updateRefreshTokenHash(user.id, tokens.refreshToken);
            return tokens;
        } catch (error) {
            console.error('Refreshing token failed', error);
            throw new ForbiddenException('Invalid refresh token');
        }
    }

    public async getTokens({ userId, email, role, rememberMe }: GetTokensPayload): Promise<AuthTokens> {
        const jwtPayload: JwtPayload = {
            sub: userId,
            email: email,
            role: role,
            rememberMe,
        };
        const [accessToken, refreshToken] = await Promise.all([
            this.jwtService.signAsync(
                jwtPayload,
                this.configService.get<string>(ConfigKey.JWT_ACCESS_EXPIRATION) || '5m',
            ),
            this.jwtService.signAsync(
                jwtPayload,
                this.configService.get<string>(
                    rememberMe ? ConfigKey.JWT_REFRESH_LONG_EXPIRATION : ConfigKey.JWT_REFRESH_SHORT_EXPIRATION,
                ) || '15m',
            ),
        ]);
        return {
            accessToken,
            refreshToken,
        };
    }

    public async remindPassword({ email }: PasswordRemindPayload): Promise<void> {
        const user = await this.usersService.findForEmailCheck(email);
        if (!user || user.status !== UserStatus.ACTIVE) return;

        const expirationMinutes = this.configService.get<number>(ConfigKey.PASSWORD_RESET_EXPIRATION_MINUTES, 60);
        const resetToken = await this.jwtService.signAsync(
            { sub: user.id, email, purpose: 'password-reset' },
            `${expirationMinutes}m`,
        );

        await this.usersService.savePasswordResetToken(user.id, resetToken);
        this.eventsService.sendEvent({
            data: `Password Reset url for ${email}: http://localhost:4200/auth/reset-password/${resetToken}`,
        });
        console.log(`Password Reset url for ${email}: http://localhost:4200/auth/reset-password/${resetToken}`);
    }

    public async resetPassword({ token, req }: PasswordResetPayload): Promise<any> {
        try {
            await this.jwtService.verifyAsync(token);
            const user = await this.usersService.findForPasswordReset(token);
            if (!user || user.passwordResetToken !== token) {
                throw new BadRequestException('Invalid password reset token');
            }
            return new Promise<LoginOutput>((resolve, reject) => {
                this.eventEmitter.emit(
                    'auth.passwordReset.initiated',
                    new AuthPasswordResetInitiatedEvent(user, req, resolve, reject),
                );
            });
        } catch (error) {
            console.error('Could not reset password', error);
            if (error instanceof BadRequestException) {
                throw error;
            }
            throw new UnauthorizedException('Could not reset password');
        }
    }

    /**
     * Change user password (requires current password)
     */
    public async changePassword({ userId, currentPassword, newPassword }: PasswordChangePayload): Promise<void> {
        const user = await this.usersService.findForAuthentication({ id: userId });

        if (!user || (currentPassword && !(await user.comparePassword(currentPassword)))) {
            throw new UnauthorizedException('Current password is incorrect');
        }

        if (currentPassword === newPassword) {
            throw new BadRequestException('New password must be different from current password');
        }

        this.passwordPolicyService.validatePasswordStrength(newPassword);
        await this.passwordPolicyService.checkPasswordHistory(userId, newPassword);
        await this.usersService.updateUser(userId, {
            password: newPassword,
        });
        const saltRounds = this.configService.get<number>(ConfigKey.SALT_ROUNDS, 10);
        const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
        await this.passwordPolicyService.addToPasswordHistory(userId, hashedPassword);
    }
}

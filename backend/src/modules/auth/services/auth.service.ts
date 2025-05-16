import {
    BadRequestException,
    ForbiddenException,
    forwardRef,
    Inject,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JWTService } from '@qc/modules/common';

import { User, UserBasicInfo, UserService } from '@qc/modules/users';
import { UserRole, UserStatus } from '@qc/shared/enums';
import * as bcrypt from 'bcrypt';
import { Request } from 'express';
import { ConfigKey } from 'src/core/enums';
import {
    AuthChallengeTokenPayload,
    AuthTokens,
    JwtPayload,
    LoginCompletePayload,
    LoginOutput,
    PasswordChangePayload,
    PasswordRemindPayload,
    PasswordResetPayload,
    RefreshTokenPayload,
} from '../interfaces';
import { ChallengeService } from './challenge.service';
import { PasswordPolicyService } from './password-policy.service';

@Injectable()
export class AuthService {
    constructor(
        private readonly usersService: UserService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
        private readonly passwordPolicyService: PasswordPolicyService,
        @Inject(forwardRef(() => ChallengeService))
        private readonly challengeService: ChallengeService,
    ) {}

    private async updateRefreshTokenHash(userId: string, refreshToken: string): Promise<void> {
        const saltRounds = 10;
        const hashedRefreshToken = await bcrypt.hash(refreshToken, saltRounds);
        await this.usersService.saveRefreshToken(userId, hashedRefreshToken);
    }

    public async validateUser(email: string, password: string): Promise<Partial<User> | null> {
        const user = await this.usersService.findForAuthentication({ email });
        if (user && (await user.comparePassword(password))) {
            if (user.status === UserStatus.PENDING) {
                throw new UnauthorizedException(
                    'Account not activated. Please check your email for verification instructions.',
                );
            }
            if (user.status === UserStatus.BLOCKED) {
                throw new UnauthorizedException('Account has been blocked. Please contact support.');
            }
            return user;
        }
        return null;
    }

    public async login(user: UserBasicInfo, req: Request): Promise<LoginOutput> {
        if (!user || !user.id || !user.email || !user.role) {
            throw new BadRequestException('Invalid user object provided for login.');
        }
        if (user.status !== UserStatus.ACTIVE) {
            throw new UnauthorizedException('Account not in valid state for login.');
        }
        const challengeResult = await this.challengeService.processNextChallenge(user.id, null, req);
        if (!challengeResult.challenge) {
            return await this.loginComplete({ userId: user.id, token: challengeResult.authChallengeToken });
        }

        return challengeResult;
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

        const tokens = await this.getTokens(userId, user.email, user.role);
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

            const tokens = await this.getTokens(user.id, user.email, user.role);
            await this.updateRefreshTokenHash(user.id, tokens.refreshToken);
            return tokens;
        } catch (error) {
            console.error('Refreshing token failed', error);
            throw new ForbiddenException('Invalid refresh token');
        }
    }

    public async getTokens(userId: string, email: string, role: UserRole): Promise<AuthTokens> {
        const jwtPayload: JwtPayload = {
            sub: userId,
            email: email,
            role: role,
        };

        const [at, rt] = await Promise.all([
            this.jwtService.signAsync(
                jwtPayload,
                this.configService.get<string>(ConfigKey.JWT_ACCESS_EXPIRATION) || '15m',
            ),
            this.jwtService.signAsync(
                jwtPayload,
                this.configService.get<string>(ConfigKey.JWT_REFRESH_EXPIRATION) || '7d',
            ),
        ]);

        return {
            accessToken: at,
            refreshToken: rt,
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
        console.log(`Password Reset Token for ${email}: ${resetToken}`);
    }

    public async resetPassword({ token, newPassword }: PasswordResetPayload): Promise<void> {
        try {
            const payload: JwtPayload = await this.jwtService.verifyAsync(token);

            const user = await this.usersService.findForPasswordReset(token);

            if (!user || user.passwordResetToken !== token) {
                throw new BadRequestException('Invalid password reset token');
            }

            this.passwordPolicyService.validatePasswordStrength(newPassword);

            await this.passwordPolicyService.checkPasswordHistory(payload.sub, newPassword);

            await this.usersService.updateUser(payload.sub, {
                password: newPassword,
                passwordResetToken: null,
            });

            const saltRounds = 10;
            const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
            await this.passwordPolicyService.addToPasswordHistory(payload.sub, hashedPassword);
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
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
        await this.passwordPolicyService.addToPasswordHistory(userId, hashedPassword);
    }
}

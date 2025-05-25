import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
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

@Injectable()
export class AuthService {
    constructor(
        private readonly userService: UserService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
        private readonly authLogService: AuthLogService,
        private readonly tokenService: TokenService,
        private readonly challengeService: ChallengeService,
    ) {}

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
            await this.authLogService.logFailedLogin(user.id, req);
            const failedAttempts = await this.userService.incrementFailedLoginAttempts(user.id);
            if (failedAttempts >= this.configService.get<number>(ConfigKey.MAX_FAILED_LOGIN_ATTEMPTS, 10)) {
                await this.userService.blockUserAccount(user.id);
                throw new UnauthorizedException(
                    'Account has been blocked due to too many failed login attempts. Please contact support.',
                );
            }
            return null;
        }

        await this.userService.resetFailedLoginAttempts(user.id);
        return user;
    }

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

    public async logout(userId: string): Promise<boolean> {
        await this.tokenService.clearRefreshToken(userId);
        return true;
    }

    public async refreshTokens({ refreshToken }: RefreshTokenPayload): Promise<AuthTokens> {
        return this.tokenService.refreshTokens({ refreshToken });
    }

    public async resetPassword({ token, req }: PasswordResetPayload): Promise<ChallengeOutput> {
        try {
            await this.jwtService.verifyAsync(token);
            const user = await this.userService.findForPasswordReset(token);
            if (!user || user.passwordResetToken !== token) {
                throw new BadRequestException('Invalid password reset token');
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

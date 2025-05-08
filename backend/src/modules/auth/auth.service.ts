import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JWTService } from '@qc/modules/common';

import { User, UserBasicInfo, UserRole, UsersService, UserStatus } from '@qc/modules/users';
import * as bcrypt from 'bcrypt';
import { AuthTokens, JwtPayload, RefreshTokenPayload, RemindPasswordPayload, ResetPasswordPayload } from './interfaces';

@Injectable()
export class AuthService {
    constructor(
        private readonly usersService: UsersService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
    ) {}

    private async updateRefreshTokenHash(userId: string, refreshToken: string): Promise<void> {
        const saltRounds = 10;
        const hashedRefreshToken = await bcrypt.hash(refreshToken, saltRounds);
        await this.usersService.saveRefreshToken(userId, hashedRefreshToken);
    }

    public async validateUser(email: string, password: string): Promise<Partial<User> | null> {
        const user = await this.usersService.findForAuthentication(email);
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

    public async login(user?: UserBasicInfo): Promise<AuthTokens> {
        if (!user || !user.id || !user.email || !user.role) {
            throw new BadRequestException('Invalid user object provided for login.');
        }

        if (user.status !== UserStatus.ACTIVE) {
            switch (user.status) {
                case UserStatus.PENDING:
                    throw new UnauthorizedException(
                        'Account not activated. Please check your email for verification instructions.',
                    );
                case UserStatus.BLOCKED:
                    throw new UnauthorizedException('Account has been blocked. Please contact support.');
                default:
                    throw new UnauthorizedException('Account not in valid state for login.');
            }
        }

        const tokens = await this.getTokens(user.id, user.email, user.role);
        await this.updateRefreshTokenHash(user.id, tokens.refreshToken);
        return tokens;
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
            this.jwtService.signAsync(jwtPayload, this.configService.get<string>('JWT_ACCESS_EXPIRATION') || '15m'),
            this.jwtService.signAsync(jwtPayload, this.configService.get<string>('JWT_ACCESS_EXPIRATION') || '15m'),
        ]);

        return {
            accessToken: at,
            refreshToken: rt,
        };
    }

    public async remindPassword({ email }: RemindPasswordPayload): Promise<void> {
        const user = await this.usersService.findForEmailCheck(email);
        if (!user || user.status !== UserStatus.ACTIVE) return;

        const expirationMinutes = this.configService.get<number>('PASSWORD_RESET_EXPIRATION_MINUTES', 60);
        const resetToken = await this.jwtService.signAsync(
            { sub: user.id, email, purpose: 'password-reset' },
            `${expirationMinutes}m`,
        );

        await this.usersService.savePasswordResetToken(user.id, resetToken);
        console.log(`Password Reset Token for ${email}: ${resetToken}`);
    }

    public async resetPassword({ token, newPassword }: ResetPasswordPayload): Promise<void> {
        try {
            const payload: JwtPayload = await this.jwtService.verifyAsync(token);

            const user = await this.usersService.findForPasswordReset(token);

            if (!user || user.passwordResetToken !== token) {
                throw new BadRequestException('Invalid password reset token');
            }

            await this.usersService.updateUser(payload.sub, {
                password: newPassword,
                passwordResetToken: null,
            });
        } catch (error) {
            console.error('Could not reset password', error);
            throw new UnauthorizedException('Could not reset password');
        }
    }
}

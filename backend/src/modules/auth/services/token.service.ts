import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JWTService } from '@qc/modules/common';
import { UserService } from '@qc/modules/users';
import { UserStatus } from '@qc/shared/enums';
import * as bcrypt from 'bcrypt';
import { ConfigKey } from 'src/core/enums';
import { AuthTokens, GetTokensPayload, JwtPayload, RefreshTokenPayload } from '../interfaces';

@Injectable()
export class TokenService {
    constructor(
        private readonly usersService: UserService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
    ) {}

    private async updateRefreshTokenHash(userId: string, refreshToken: string): Promise<void> {
        const saltRounds = this.configService.get<number>(ConfigKey.SALT_ROUNDS, 10);
        const hashedRefreshToken = await bcrypt.hash(refreshToken, saltRounds);
        await this.usersService.saveRefreshToken(userId, hashedRefreshToken);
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

    public async updateUserRefreshToken(userId: string, refreshToken: string): Promise<void> {
        await this.updateRefreshTokenHash(userId, refreshToken);
    }

    public async clearRefreshToken(userId: string): Promise<void> {
        await this.usersService.saveRefreshToken(userId, null);
    }
}

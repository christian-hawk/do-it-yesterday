import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    InternalServerErrorException,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MfaEntity } from '@qc/modules/auth/entities';
import { ChallengeDelivery, ChallengeReason, ChallengeType, MfaType } from '@qc/modules/auth/enums';
import { JWTService } from '@qc/modules/common';

import { User, UserBasicInfo, UserRole, UserService, UserStatus } from '@qc/modules/users';
import * as bcrypt from 'bcrypt';
import { Request } from 'express';
import {
    AuthChallengeTokenPayload,
    AuthTokens,
    Challenge,
    JwtPayload,
    LoginCompletePayload,
    LoginOutput,
    PasswordRemindPayload,
    PasswordResetPayload,
    RefreshTokenPayload,
} from '../interfaces';
import { DeviceService } from './device.service';
import { MfaService } from './mfa.service';
import { PasswordPolicyService } from './password-policy.service';

@Injectable()
export class AuthService {
    constructor(
        private readonly usersService: UserService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
        private readonly mfaService: MfaService,
        private readonly deviceService: DeviceService,
        private readonly passwordPolicyService: PasswordPolicyService,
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

    public async login(user: UserBasicInfo, req: Request): Promise<LoginOutput> {
        if (!user || !user.id || !user.email || !user.role) {
            throw new BadRequestException('Invalid user object provided for login.');
        }
        if (user.status !== UserStatus.ACTIVE) {
            throw new UnauthorizedException('Account not in valid state for login.');
        }

        let challenge: Challenge | undefined;
        let mfaMethods: MfaEntity[] = [];
        let authChallengeTokenPayload: AuthChallengeTokenPayload | null = null;

        if (this.configService.get<boolean>('MFA_REQUIRED')) {
            mfaMethods = await this.mfaService.getUserMfaMethods(user.id);
            authChallengeTokenPayload = {
                sub: user.id,
                mfaRequired: true,
                mfaConfigured: mfaMethods.length > 0,
                mfaVerified: false,
                deviceVerified: false,
            };

            if (mfaMethods.length > 0) {
                const defaultMfaMethod = mfaMethods.find((m) => m.isDefault) || mfaMethods[0];
                if (!defaultMfaMethod) {
                    console.error(`User ${user.id} has MFA methods but no default found.`);
                    throw new InternalServerErrorException('MFA configuration error.');
                }
                if (defaultMfaMethod.type !== MfaType.TOTP) {
                    await this.mfaService.generateAndSendOtp(defaultMfaMethod.id);
                }
                authChallengeTokenPayload.mfaMethodId = defaultMfaMethod.id;
                challenge = {
                    type: ChallengeType.MFA,
                    reason: ChallengeReason.REQUIRED,
                    delivery: this.mfaService.getChallengeType(defaultMfaMethod.type),
                };
            } else {
                challenge = {
                    type: ChallengeType.MFA_CONFIG,
                    reason: ChallengeReason.REQUIRED,
                    delivery: ChallengeDelivery.INLINE,
                };
            }
        }

        if (authChallengeTokenPayload && challenge) {
            const token = await this.jwtService.signAsync(
                authChallengeTokenPayload,
                this.configService.get<string>('AUTH_SESSION_TOKEN_EXPIRATION') || '10m',
            );
            return { authChallengeToken: token, challenge };
        } else {
            const deviceInfo = await this.deviceService.handleDeviceVerification(user.id, req);

            if (deviceInfo && deviceInfo.isNewDevice) {
                const deviceChallengePayload: AuthChallengeTokenPayload = {
                    sub: user.id,
                    mfaRequired: false,
                    mfaConfigured: false,
                    mfaVerified: true,
                    deviceVerified: false,
                };
                const token = await this.jwtService.signAsync(
                    deviceChallengePayload,
                    this.configService.get<string>('AUTH_SESSION_TOKEN_EXPIRATION') || '10m',
                );
                challenge = {
                    type: ChallengeType.DEVICE_VERIFICATION,
                    reason: ChallengeReason.UNKNOWN_DEVICE,
                    delivery: ChallengeDelivery.EMAIL,
                };
                return { authChallengeToken: token, challenge };
            } else if (deviceInfo === null) {
                throw new BadRequestException('Could not verify device information.');
            } else {
                const tokens = await this.getTokens(user.id, user.email, user.role);
                await this.updateRefreshTokenHash(user.id, tokens.refreshToken);
                return { ...tokens };
            }
        }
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

        const { mfaRequired, mfaVerified, deviceVerified } = incomingPayload || {};
        if (!incomingPayload || (mfaRequired && (!mfaVerified || !deviceVerified))) {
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
            this.jwtService.signAsync(jwtPayload, this.configService.get<string>('JWT_ACCESS_EXPIRATION') || '15m'),
            this.jwtService.signAsync(jwtPayload, this.configService.get<string>('JWT_REFRESH_EXPIRATION') || '7d'),
        ]);

        return {
            accessToken: at,
            refreshToken: rt,
        };
    }

    public async remindPassword({ email }: PasswordRemindPayload): Promise<void> {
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

    public async resetPassword({ token, newPassword }: PasswordResetPayload): Promise<void> {
        try {
            const payload: JwtPayload = await this.jwtService.verifyAsync(token);

            const user = await this.usersService.findForPasswordReset(token);

            if (!user || user.passwordResetToken !== token) {
                throw new BadRequestException('Invalid password reset token');
            }

            // Check password against policy
            this.passwordPolicyService.validatePasswordStrength(newPassword);

            // Check if this password was used before
            await this.passwordPolicyService.checkPasswordHistory(payload.sub, newPassword);

            const updatedUser = await this.usersService.updateUser(payload.sub, {
                password: newPassword,
                passwordResetToken: null,
            });

            // Add the new password to history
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
    public async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
        const user = await this.usersService.findForAuthentication(userId);

        if (!user || !(await user.comparePassword(currentPassword))) {
            throw new UnauthorizedException('Current password is incorrect');
        }

        // Check password against policy
        this.passwordPolicyService.validatePasswordStrength(newPassword);

        // Check if this password was used before
        await this.passwordPolicyService.checkPasswordHistory(userId, newPassword);

        // Update the password
        await this.usersService.updateUser(userId, {
            password: newPassword,
        });

        // Add the new password to history
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
        await this.passwordPolicyService.addToPasswordHistory(userId, hashedPassword);

        // In a real implementation, you would invalidate all sessions here
        // and send an email notification about the password change
    }
}

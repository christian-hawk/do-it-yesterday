import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChallengeDelivery, ChallengeReason, ChallengeType } from '@qc/modules/auth/enums';
import { JWTService } from '@qc/modules/common';

import { User, UserBasicInfo, UserRole, UserService, UserStatus } from '@qc/modules/users';
import * as bcrypt from 'bcrypt';
import { Request } from 'express';
import {
    AuthSessionTokenPayload,
    AuthTokens,
    Challenge,
    JwtPayload,
    loginOutput,
    RefreshTokenPayload,
    RemindPasswordPayload,
    ResetPasswordPayload,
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

    public async login(user?: UserBasicInfo, req?: Request): Promise<loginOutput> {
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

        const temporaryPayload: AuthSessionTokenPayload = {
            sub: user.id,
            mfa_required: false,
            mfa_verified: false,
            device_verified: true,
        };
        let sessionToken: string | null = null;
        let challenge: Challenge | undefined;
        let deviceInfo;

        if (this.configService.get<boolean>('MFA_REQUIRED')) {
            const mfaMethods = await this.mfaService.getUserMfaMethods(user.id);

            if (mfaMethods.length === 1) {
                await this.mfaService.generateAndSendOtp(mfaMethods[0].id);
            }

            temporaryPayload.mfa_required = true;

            sessionToken = await this.jwtService.signAsync(
                temporaryPayload,
                this.configService.get<string>('AUTH_SESSION_TOKEN_EXPIRATION') || '10m',
            );

            challenge = {
                type: ChallengeType.MFA,
                reason: ChallengeReason.REQUIRED,
                delivery:
                    mfaMethods.length > 1
                        ? ChallengeDelivery.CHOOSE_METHOD
                        : mfaMethods[0]
                          ? this.mfaService.getChallengeType(mfaMethods[0].type)
                          : null,
            };
        }

        if (req) {
            const userAgent = req.headers['user-agent'] || 'Unknown';
            const ipAddress = req.ip || '0.0.0.0';
            const fingerprint = (req.headers['x-device-fingerprint'] as string) || 'unknown';

            deviceInfo = await this.deviceService.detectDevice({
                userId: user.id,
                userAgent,
                ipAddress,
                fingerprint,
            });
        }

        if (deviceInfo && deviceInfo.isNewDevice) {
            const requireDeviceVerification = this.configService.get<boolean>('REQUIRE_DEVICE_VERIFICATION', true);

            if (requireDeviceVerification) {
                console.log(`New device detected, verification token: ${deviceInfo.verificationToken}`);
                temporaryPayload.device_verified = false;
                sessionToken = await this.jwtService.signAsync(
                    temporaryPayload,
                    this.configService.get<string>('AUTH_SESSION_TOKEN_EXPIRATION') || '10m',
                );
            }
        }

        if (sessionToken) {
            return {
                sessionToken,
                challenge,
            };
        } else {
            const tokens = await this.getTokens(user.id, user.email, user.role);
            await this.updateRefreshTokenHash(user.id, tokens.refreshToken);
            return {
                ...tokens,
            };
        }
    }

    /**
     * Complete login after MFA verification
     */
    public async loginWithMfa(
        temporaryToken: string,
        mfaMethodId: string,
        code: string,
        req?: Request,
    ): Promise<AuthTokens> {
        try {
            // Verify the temporary token
            //const payload = (await this.jwtService.verifyAsync(temporaryToken)) as TemporaryAuthPayload;

            // if (!payload.requiresMfa || !payload.availableMfaMethods?.includes(mfaMethodId)) {
            //     throw new BadRequestException('Invalid MFA method or temporary token');
            // }

            // Verify the MFA code
            const verified = await this.mfaService.verifyMfaMethod({
                mfaMethodId,
                code,
            });

            if (!verified) {
                throw new UnauthorizedException('Invalid MFA code');
            }

            // Track device information if available
            // let deviceInfo;
            // if (req) {
            //     const userAgent = req.headers['user-agent'] || 'Unknown';
            //     const ipAddress = req.ip || '0.0.0.0';
            //     const fingerprint = (req.headers['x-device-fingerprint'] as string) || 'unknown';
            //
            //     // Track the device used for login
            //     deviceInfo = await this.deviceService.detectDevice({
            //         userId: payload.sub,
            //         userAgent,
            //         ipAddress,
            //         fingerprint,
            //     });
            // }

            // Generate access and refresh tokens
            // const tokens = await this.getTokens(payload.sub, payload.email, payload.role);
            // await this.updateRefreshTokenHash(payload.sub, tokens.refreshToken);
            return {
                accessToken: '',
                refreshToken: '',
            };
        } catch (error) {
            if (error instanceof UnauthorizedException || error instanceof BadRequestException) {
                throw error;
            }
            throw new UnauthorizedException('MFA verification failed');
        }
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

    /**
     * Admin function to reset a user's password
     */
    public async adminResetPassword(adminUserId: string, targetUserId: string, reason: string): Promise<string> {
        // Check if the admin user exists and has admin role
        const adminUser = await this.usersService.findById(adminUserId);
        if (!adminUser || adminUser.role !== UserRole.ADMIN) {
            throw new ForbiddenException('Only administrators can reset passwords');
        }

        // Check if the target user exists
        const targetUser = await this.usersService.findById(targetUserId);
        if (!targetUser) {
            throw new NotFoundException('User not found');
        }

        // Generate a temporary password
        const temporaryPassword = this.passwordPolicyService.generateSecureTemporaryPassword();

        // Update the user's password
        await this.usersService.updateUser(targetUserId, {
            password: temporaryPassword,
        });

        // In a real implementation, you would:
        // 1. Log this action in an audit trail
        // 2. Send notification to the user
        // 3. Invalidate all sessions for the user

        console.log(`Admin ${adminUser.email} reset password for user ${targetUser.email}. Reason: ${reason}`);

        return temporaryPassword;
    }
}

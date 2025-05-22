import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '@qc/modules/auth/services/auth.service';
import { PasswordPolicyService } from '@qc/modules/auth/services/password-policy.service';
import { JWTService } from '@qc/modules/common';
import { UserService } from '@qc/modules/users';
import { ChallengeDelivery, ChallengeReason, ChallengeType, MfaStatus, MfaType } from '@qc/shared/enums';
import { Request } from 'express';

import { ConfigKey } from 'src/core/enums';
import {
    AuthChallengeTokenPayload,
    Challenge,
    ChallengeOutput,
    ChallengeRequestOtpPayload,
    ChallengeResendOtpPayload,
    ChallengeVerifyOtpPayload,
    ProcessNextChallengePayload,
} from '../interfaces';
import { DeviceService } from './device.service';
import { MfaService } from './mfa.service';
import { OnEvent } from '@nestjs/event-emitter';
import { DeviceVerifiedEvent } from '../events/device-verified.event';
import { AuthLoginInitiatedEvent } from '../events/auth-login-initiated.event';

@Injectable()
export class ChallengeService {
    private readonly mfaChallengeDeliveryMapping = {
        [MfaType.SMS]: ChallengeDelivery.SMS,
        [MfaType.TOTP]: ChallengeDelivery.TOTP,
    };

    constructor(
        private readonly mfaService: MfaService,
        private readonly userService: UserService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
        private readonly passwordPolicyService: PasswordPolicyService,
        private readonly deviceService: DeviceService,
        private readonly authService: AuthService,
    ) {}

    @OnEvent('auth.device.verified')
    async handleDeviceVerifiedEvent(event: DeviceVerifiedEvent): Promise<void> {
        const { userId, incomingPayload, req, resolve, reject } = event;
        try {
            const updatedPayload = {
                ...incomingPayload,
                deviceVerified: true,
            };
            const intermediateToken = await this.jwtService.signAsync(
                updatedPayload,
                this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
            );
            const challengeOutput = await this.processNextChallenge({ userId, token: intermediateToken, req });
            resolve(challengeOutput);
        } catch (error) {
            reject(error);
        }
    }

    @OnEvent('auth.login.initiated')
    async handleAuthLoginInitiatedEvent(event: AuthLoginInitiatedEvent): Promise<void> {
        const { user, req, rememberMe, resolve, reject } = event;
        try {
            const challengeResult = await this.processNextChallenge({ userId: user.id, token: null, rememberMe, req });
            if (!challengeResult.challenge) {
                const loginOutput = await this.authService.loginComplete({
                    userId: user.id,
                    token: challengeResult.authChallengeToken,
                });
                resolve(loginOutput);
            } else {
                resolve(challengeResult);
            }
        } catch (error) {
            reject(error);
        }
    }

    private async validateToken({ userId, token }: { userId: string; token: string }) {
        const user = await this.userService.findById(userId);
        if (!user) throw new NotFoundException('User not found');
        let incomingPayload: AuthChallengeTokenPayload;
        try {
            incomingPayload = await this.jwtService.verifyAsync(token);
        } catch {
            throw new UnauthorizedException('Invalid or expired challenge token.');
        }
        if (!incomingPayload.mfaRequired) {
            throw new BadRequestException('MFA verification not expected for this session.');
        }
        return incomingPayload;
    }

    /**
     * Change MFA Method in Challenge
     */
    public async changeMfaMethod({ userId, mfaMethodId, token }: ChallengeRequestOtpPayload): Promise<ChallengeOutput> {
        const incomingPayload = await this.validateToken({ userId, token });
        const mfaMethod = await this.mfaService.findById(mfaMethodId);
        if (!mfaMethod || mfaMethod.status !== MfaStatus.ACTIVE) {
            throw new BadRequestException('Invalid MFA Method.');
        }
        if (mfaMethod.type !== MfaType.TOTP) {
            await this.mfaService.generateAndSendOtp(mfaMethod.id);
        }
        delete incomingPayload.exp;
        delete incomingPayload.iat;
        const deviceChallengePayload: AuthChallengeTokenPayload = {
            ...incomingPayload,
            mfaMethodId,
        };
        const authChallengeToken = await this.jwtService.signAsync(
            deviceChallengePayload,
            this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
        );
        const challenge: Challenge = {
            type: ChallengeType.MFA,
            reason: ChallengeReason.REQUIRED,
            delivery: this.getChallengeType(mfaMethod.type),
        };
        if (mfaMethod.type === MfaType.SMS) {
            challenge.details = {
                phoneNumber: mfaMethod.identifier,
            };
        }
        return {
            authChallengeToken,
            challenge,
        };
    }

    /**
     * Verify OTP Challenge
     */
    public async verifyOtp({ userId, token, code, req }: ChallengeVerifyOtpPayload): Promise<ChallengeOutput> {
        const incomingPayload = await this.validateToken({ userId, token });
        if (!incomingPayload.mfaMethodId) {
            throw new BadRequestException('Missing MFA method id.');
        }
        const isMfaVerified = await this.mfaService.verifyMfaMethod({
            mfaMethodId: incomingPayload.mfaMethodId,
            code,
            req,
        });
        if (!isMfaVerified) {
            throw new UnauthorizedException('Invalid MFA code.');
        }
        delete incomingPayload.exp;
        delete incomingPayload.iat;
        const updatedPayload = {
            ...incomingPayload,
            mfaVerified: true,
        };
        const intermediateToken = await this.jwtService.signAsync(
            updatedPayload,
            this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
        );
        return this.processNextChallenge({ userId, token: intermediateToken, req });
    }

    /**
     * Resend OTP Challenge
     */
    public async resendOtp({ userId, token }: ChallengeResendOtpPayload): Promise<ChallengeOutput> {
        const incomingPayload = await this.validateToken({ userId, token });
        if (!incomingPayload.mfaMethodId) {
            throw new BadRequestException('Missing MFA method id.');
        }
        await this.mfaService.generateAndSendOtp(incomingPayload.mfaMethodId);
        delete incomingPayload.exp;
        delete incomingPayload.iat;
        const updatedPayload = {
            ...incomingPayload,
        };
        const intermediateToken = await this.jwtService.signAsync(
            updatedPayload,
            this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
        );
        return {
            authChallengeToken: intermediateToken,
        };
    }

    /**
     * Get challenge type by MFA type
     */
    public getChallengeType(mfaType: MfaType) {
        return this.mfaChallengeDeliveryMapping[mfaType];
    }

    async changePassword({
        userId,
        token,
        currentPassword,
        newPassword,
        req,
    }: {
        userId: string;
        token: string;
        currentPassword: string;
        newPassword: string;
        req: Request;
    }): Promise<ChallengeOutput> {
        let incomingPayload: AuthChallengeTokenPayload;
        try {
            incomingPayload = await this.jwtService.verifyAsync(token);
        } catch {
            throw new UnauthorizedException('Invalid or expired challenge token.');
        }

        await this.authService.changePassword({ userId, currentPassword, newPassword });

        delete incomingPayload.exp;
        delete incomingPayload.iat;

        const updatedPayload = {
            ...incomingPayload,
            passwordChangeRequired: false,
        };

        const intermediateToken = await this.jwtService.signAsync(
            updatedPayload,
            this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
        );

        return this.processNextChallenge({ userId, token: intermediateToken, req });
    }

    /**
     * Process next challenge in the authentication flow
     */
    public async processNextChallenge({
        userId,
        token,
        rememberMe,
        req,
        passwordChangeRequired = false,
    }: ProcessNextChallengePayload): Promise<ChallengeOutput> {
        let payload: AuthChallengeTokenPayload;

        if (token) {
            try {
                payload = await this.jwtService.verifyAsync(token);
            } catch {
                throw new UnauthorizedException('Invalid or expired challenge token.');
            }

            delete payload.exp;
            delete payload.iat;
            payload = { ...payload };
        } else {
            payload = {
                sub: userId,
                mfaRequired: this.configService.get(ConfigKey.MFA_REQUIRED)!,
                mfaConfigured: false,
                mfaVerified: false,
                deviceVerified: false,
                passwordChangeRequired,
                rememberMe,
            };
        }

        let challenge: Challenge | undefined;

        if (payload.mfaRequired && !payload.mfaVerified) {
            if (!payload.mfaMethodId) {
                const mfaMethod = await this.mfaService.getUserDefaultMfaMethod(userId);
                payload.mfaConfigured = !!mfaMethod;

                if (mfaMethod) {
                    if (mfaMethod.type !== MfaType.TOTP) {
                        await this.mfaService.generateAndSendOtp(mfaMethod.id);
                    }
                    payload.mfaMethodId = mfaMethod.id;

                    challenge = {
                        type: ChallengeType.MFA,
                        reason: ChallengeReason.REQUIRED,
                        delivery: this.getChallengeType(mfaMethod.type),
                        details: mfaMethod.type === MfaType.SMS ? { phoneNumber: mfaMethod.identifier } : undefined,
                    };
                } else {
                    challenge = {
                        type: ChallengeType.MFA_CONFIG,
                        reason: ChallengeReason.REQUIRED,
                        delivery: ChallengeDelivery.INLINE,
                    };
                }

                const authChallengeToken = await this.jwtService.signAsync(
                    payload,
                    this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
                );

                return { authChallengeToken, challenge };
            }

            if (!token) {
                token = await this.jwtService.signAsync(
                    payload,
                    this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
                );
            }
            return { authChallengeToken: token };
        }

        if (!payload.deviceVerified && req) {
            const deviceInfo = await this.deviceService.handleDeviceVerification(userId, req);
            if (deviceInfo && deviceInfo.isNewDevice) {
                challenge = {
                    type: ChallengeType.DEVICE_VERIFICATION,
                    reason: ChallengeReason.UNKNOWN_DEVICE,
                    delivery: ChallengeDelivery.EMAIL,
                };
            } else if (deviceInfo === null) {
                throw new BadRequestException('Could not verify device information.');
            } else {
                payload.deviceVerified = true;
            }
        }

        if (challenge && challenge.type === ChallengeType.DEVICE_VERIFICATION) {
            const authChallengeToken = await this.jwtService.signAsync(
                payload,
                this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
            );

            return { authChallengeToken, challenge };
        }

        if ((payload.mfaVerified || !payload.mfaRequired) && payload.deviceVerified) {
            const passwordStatus = await this.passwordPolicyService.checkPasswordExpirationForUser(userId);
            if ((!payload.passwordChangeRequired && passwordStatus.needsChange) || payload.passwordChangeRequired) {
                payload.passwordChangeRequired = passwordStatus.needsChange && !passwordStatus.inGracePeriod;
                challenge = {
                    type: ChallengeType.PASSWORD_CHANGE,
                    reason: passwordStatus.inGracePeriod ? ChallengeReason.EXPIRES : ChallengeReason.EXPIRED,
                    delivery: ChallengeDelivery.INLINE,
                };
            }
        }
        const authChallengeToken = await this.jwtService.signAsync(
            payload,
            this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
        );

        return {
            authChallengeToken,
            challenge,
        };
    }

    @OnEvent('auth.passwordReset.initiated')
    async resetPassword(event: AuthLoginInitiatedEvent): Promise<void> {
        const { user, req, resolve, reject } = event;
        try {
            const challengeResult = await this.processNextChallenge({
                userId: user.id,
                token: null,
                rememberMe: false,
                passwordChangeRequired: true,
                req,
            });
            resolve(challengeResult);
        } catch (error) {
            reject(error);
        }
    }
}

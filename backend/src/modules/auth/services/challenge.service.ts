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
import { UserService } from '@qc/modules/users';
import { ChallengeDelivery, ChallengeReason, ChallengeType, DeviceStatus, MfaStatus, MfaType } from '@qc/shared/enums';
import * as bcrypt from 'bcrypt';

import { ConfigKey } from 'src/core/enums';
import {
    AuthChallengeTokenPayload,
    Challenge,
    ChallengeChangePasswordPayload,
    ChallengeOutput,
    ChallengeRequestOtpPayload,
    ChallengeResendOtpPayload,
    ChallengeVerifyOtpPayload,
    DeviceVerifyPayload,
    ProcessNextChallengePayload,
} from '../interfaces';
import { AuthLogService } from './auth-log.service';
import { DeviceService } from './device.service';
import { MfaService } from './mfa.service';
import { PasswordHistoryService } from './password-history.service';
import { PasswordService } from './password.service';

@Injectable()
export class ChallengeService {
    private readonly mfaChallengeDeliveryMapping = {
        [MfaType.SMS]: ChallengeDelivery.SMS,
        [MfaType.TOTP]: ChallengeDelivery.TOTP,
    };

    constructor(
        private readonly mfaService: MfaService,
        @Inject(forwardRef(() => UserService))
        private readonly userService: UserService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
        private readonly passwordService: PasswordService,
        private readonly passwordHistoryService: PasswordHistoryService,
        private readonly deviceService: DeviceService,
        private readonly authLogService: AuthLogService,
    ) {}

    /**
     * Validates a challenge token and ensures MFA is required for the session.
     *
     * @param params - Token validation parameters
     * @param params.userId - The user's unique identifier
     * @param params.token - The challenge token to validate
     * @returns Promise containing the decoded token payload
     * @throws {NotFoundException} When user is not found
     * @throws {UnauthorizedException} When token is invalid or expired
     * @throws {BadRequestException} When MFA is not expected for this session
     */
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
     * Changes the MFA method for an ongoing authentication challenge.
     * Generates new OTP for SMS methods and updates the challenge token.
     *
     * @param params - MFA method change parameters
     * @param params.userId - The user's unique identifier
     * @param params.mfaMethodId - The new MFA method ID to use
     * @param params.token - Current challenge token
     * @returns Promise containing updated challenge with new MFA method
     * @throws {BadRequestException} When MFA method is invalid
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
     * Verifies an OTP code during the authentication challenge process.
     * Updates the challenge token with MFA verification status on success.
     *
     * @param params - OTP verification parameters
     * @param params.userId - The user's unique identifier
     * @param params.token - Current challenge token
     * @param params.code - The OTP code to verify
     * @param params.req - Express request object for logging
     * @returns Promise containing the next challenge or completion status
     * @throws {BadRequestException} When MFA method ID is missing
     * @throws {UnauthorizedException} When OTP code is invalid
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
     * Resends an OTP code for SMS-based MFA methods during authentication.
     *
     * @param params - OTP resend parameters
     * @param params.userId - The user's unique identifier
     * @param params.token - Current challenge token
     * @returns Promise containing updated challenge token
     * @throws {BadRequestException} When MFA method ID is missing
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
     * Maps MFA type to the corresponding challenge delivery type.
     *
     * @param mfaType - The MFA method type (SMS or TOTP)
     * @returns The corresponding challenge delivery type
     */
    public getChallengeType(mfaType: MfaType) {
        return this.mfaChallengeDeliveryMapping[mfaType];
    }

    /**
     * Processes password change during the authentication challenge flow.
     * Validates and sets the new password, then continues with remaining challenges.
     *
     * @param params - Password change parameters
     * @param params.userId - The user's unique identifier
     * @param params.token - Current challenge token
     * @param params.newPassword - The new password to set
     * @param params.confirmPassword - Password confirmation
     * @param params.req - Express request object
     * @returns Promise containing the next challenge or completion status
     * @throws {UnauthorizedException} When challenge token is invalid or expired
     */
    public async changePassword({
        userId,
        token,
        newPassword,
        confirmPassword,
        req,
    }: ChallengeChangePasswordPayload): Promise<ChallengeOutput> {
        let incomingPayload: AuthChallengeTokenPayload;
        try {
            incomingPayload = await this.jwtService.verifyAsync(token);
        } catch {
            throw new UnauthorizedException('Invalid or expired challenge token.');
        }

        // Set the new password
        await this.passwordService.setPassword({ userId, newPassword, confirmPassword });

        // Clear the password reset token to ensure single-use
        await this.userService.savePasswordResetToken(userId, null);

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
     * Determines and processes the next required challenge in the authentication flow.
     * Handles MFA, device verification, and password change requirements.
     *
     * @param params - Challenge processing parameters
     * @param params.userId - The user's unique identifier
     * @param params.token - Current challenge token (optional for initial call)
     * @param params.rememberMe - Whether to remember the user's session
     * @param params.req - Express request object
     * @param params.passwordChangeRequired - Whether password change is mandatory
     * @returns Promise containing the next challenge or authentication completion
     * @throws {UnauthorizedException} When challenge token is invalid or expired
     * @throws {BadRequestException} When device verification fails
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

        const deviceVerificationRequired = this.configService.get<string>(ConfigKey.DEVICE_VERIFICATION_REQUIRED) === 'true';

        if (deviceVerificationRequired && !payload.deviceVerified && req) {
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
        } else if (!deviceVerificationRequired) {
            payload.deviceVerified = true;
        }

        if (challenge && challenge.type === ChallengeType.DEVICE_VERIFICATION) {
            const authChallengeToken = await this.jwtService.signAsync(
                payload,
                this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
            );

            return { authChallengeToken, challenge };
        }

        if ((payload.mfaVerified || !payload.mfaRequired) && payload.deviceVerified) {
            const passwordStatus = await this.passwordHistoryService.checkPasswordExpirationForUser(userId);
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

    /**
     * Verifies a device using the provided verification code.
     * Marks the device as trusted and continues with the authentication flow.
     *
     * @param params - Device verification parameters
     * @param params.code - The device verification code
     * @param params.userId - The user's unique identifier
     * @param params.token - Current challenge token
     * @param params.req - Express request object
     * @returns Promise containing the next challenge or completion status
     * @throws {UnauthorizedException} When token is invalid or MFA not verified
     * @throws {NotFoundException} When no pending device verification is found
     * @throws {BadRequestException} When verification code is invalid
     */
    async verifyDevice({ code, userId, token, req }: DeviceVerifyPayload): Promise<ChallengeOutput> {
        let incomingPayload: AuthChallengeTokenPayload;
        try {
            incomingPayload = await this.jwtService.verifyAsync(token);
        } catch {
            throw new UnauthorizedException('Invalid or expired challenge token.');
        }
        if (incomingPayload.mfaRequired && !incomingPayload.mfaVerified) {
            throw new UnauthorizedException('Verify MFA first');
        }
        const device = await this.deviceService.findExistingDevice({
            userId,
            req,
            deviceStatus: DeviceStatus.PENDING,
        });
        if (!device || !device.verificationCode) {
            throw new NotFoundException('No pending device verification found.');
        }
        const isValid = await bcrypt.compare(code, device.verificationCode);
        if (!isValid) {
            if (req && userId) {
                await this.authLogService.logInvalidDeviceVerification(userId, req);
            }
            throw new BadRequestException('Invalid verification code.');
        }
        await this.deviceService.markDeviceTrusted(device?.id);
        delete incomingPayload.exp;
        delete incomingPayload.iat;
        const updatedPayload = {
            ...incomingPayload,
            deviceVerified: true,
        };
        const intermediateToken = await this.jwtService.signAsync(
            updatedPayload,
            this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
        );
        return await this.processNextChallenge({ userId, token: intermediateToken, req });
    }
}

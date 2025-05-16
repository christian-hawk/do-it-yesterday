import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JWTService } from '@qc/modules/common';
import { UserService } from '@qc/modules/users';
import { ChallengeDelivery, ChallengeReason, ChallengeType, MfaStatus, MfaType } from '@qc/shared/enums';

import { ConfigKey } from 'src/core/enums';
import {
    AuthChallengeTokenPayload,
    Challenge,
    ChallengeOutput,
    ChallengeRequestOTPPayload,
    ChallengeVerifyOTPPayload,
} from '../interfaces';
import { DeviceService } from './device.service';
import { MfaService } from './mfa.service';

@Injectable()
export class ChallengeService {
    private readonly mfaChallengeDeliveryMapping = {
        [MfaType.SMS]: ChallengeDelivery.SMS,
        [MfaType.TOTP]: ChallengeDelivery.TOTP,
    };

    constructor(
        private readonly mfaService: MfaService,
        private readonly userService: UserService,
        private readonly deviceService: DeviceService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
    ) {}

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
    public async changeMfaMethod({ userId, mfaMethodId, token }: ChallengeRequestOTPPayload): Promise<ChallengeOutput> {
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
    public async verifyOTP({ userId, token, code, req }: ChallengeVerifyOTPPayload): Promise<ChallengeOutput> {
        const incomingPayload = await this.validateToken({ userId, token });
        if (!incomingPayload.mfaMethodId) {
            throw new BadRequestException('Missing MFA method id.');
        }
        const isMfaVerified = await this.mfaService.verifyMfaMethod({ mfaMethodId: incomingPayload.mfaMethodId, code });
        if (!isMfaVerified) {
            throw new UnauthorizedException('Invalid MFA code.');
        }
        delete incomingPayload.exp;
        delete incomingPayload.iat;
        const deviceChallengePayload: AuthChallengeTokenPayload = {
            ...incomingPayload,
            mfaVerified: true,
        };
        let challenge: Challenge | undefined;
        const deviceInfo = await this.deviceService.handleDeviceVerification(userId, req);
        if (deviceInfo) {
            if (deviceInfo.isNewDevice) {
                challenge = {
                    type: ChallengeType.DEVICE_VERIFICATION,
                    reason: ChallengeReason.UNKNOWN_DEVICE,
                    delivery: ChallengeDelivery.EMAIL,
                };
            } else {
                deviceChallengePayload.deviceVerified = true;
            }
        } else if (deviceInfo === null) {
            throw new BadRequestException('Could not verify device information after MFA.');
        }
        const authChallengeToken = await this.jwtService.signAsync(
            deviceChallengePayload,
            this.configService.get<string>(ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION) || '10m',
        );
        return {
            authChallengeToken,
            challenge,
        };
    }

    /**
     * Get challenge type by MFA type
     */
    public getChallengeType(mfaType: MfaType) {
        return this.mfaChallengeDeliveryMapping[mfaType];
    }
}

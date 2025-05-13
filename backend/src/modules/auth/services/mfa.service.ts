import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HelpersService, JWTService } from '@qc/modules/common';
import { UserService } from '@qc/modules/users';
import * as bcrypt from 'bcrypt';
import { addMinutes, differenceInSeconds, isAfter } from 'date-fns';
import { authenticator } from 'otplib';
import { v4 as uuid } from 'uuid';
import { MfaEntity } from '../entities';
import { ChallengeDelivery, ChallengeReason, ChallengeType, MfaStatus, MfaType } from '@qc/shared/enums';
import {
    AuthChallengeTokenPayload,
    Challenge,
    ChallengeOutput,
    MfaSetupPayload,
    OtpVerifyPayloadInterface,
    VerifyMFAMethodPayload,
} from '../interfaces';
import { MfaRepository } from '../repositories/mfa.repository';
import { DeviceService } from '../services';

@Injectable()
export class MfaService {
    private readonly totpOptions: Parameters<typeof authenticator.create>[0];
    private readonly mfaChallengeDeliveryMapping = {
        [MfaType.SMS]: ChallengeDelivery.SMS,
        [MfaType.TOTP]: ChallengeDelivery.TOTP,
    };

    constructor(
        private readonly mfaRepository: MfaRepository,
        private readonly userService: UserService,
        private readonly deviceService: DeviceService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
        private readonly helpersService: HelpersService,
    ) {
        this.totpOptions = {
            digits: 6,
            step: 30, // 30 seconds validity for TOTP
            window: 1, // Allow 1 step before/after for clock drift
        };

        authenticator.options = this.totpOptions;
    }

    /**
     * Setup a new MFA method for a user
     */
    async setupMfaMethod({ userId, type, identifier, isDefault }: MfaSetupPayload): Promise<{
        id: string;
        type: MfaType;
        otpAuthUri?: string;
        secretKey?: string;
    }> {
        const user = await this.userService.findById(userId);
        if (!user) {
            throw new NotFoundException('User not found');
        }

        const existingMethod = await this.mfaRepository.findOneExtended({
            where: {
                userId,
            },
        });

        if (existingMethod && existingMethod.status === MfaStatus.ACTIVE && existingMethod.type === type) {
            throw new ConflictException(`MFA method of type ${type} is already set up for this user`);
        }

        const existingMethods = await this.mfaRepository.findAllExtended({
            where: {
                userId,
            },
        });

        const shouldBeDefault = isDefault !== undefined ? isDefault : existingMethods.length === 0;
        if (shouldBeDefault && existingMethods.length > 1) {
            await this.mfaRepository.update(
                existingMethods.map((mfaMethod) => mfaMethod.id),
                {
                    isDefault: false,
                },
            );
        }
        let secret: string;
        let finalIdentifier: string;
        let otpAuthUri: string | undefined;
        let otp: string | undefined;

        switch (type) {
            case MfaType.TOTP:
                secret = authenticator.generateSecret();
                finalIdentifier = 'totp';
                otpAuthUri = authenticator.keyuri(
                    user.email,
                    this.configService.get<string>('APP_NAME', 'QC App'),
                    secret,
                );
                break;

            case MfaType.SMS:
                if (!identifier) {
                    throw new BadRequestException('Phone number is required for SMS MFA');
                }

                if (!identifier.match(/^\+[1-9]\d{1,14}$/)) {
                    throw new BadRequestException('Invalid phone number format. Must start with + and country code');
                }

                finalIdentifier = identifier;
                otp = this.helpersService.generateNumericOtp(6);
                secret = await bcrypt.hash(otp, 10);
                console.log(`SMS OTP for ${finalIdentifier}: ${otp}`);
                break;

            default:
                throw new BadRequestException(`Unsupported MFA method: ${String(type)}`);
        }

        let mfaMethod: MfaEntity | null;

        if (existingMethod && existingMethod.status === MfaStatus.PENDING) {
            await this.mfaRepository.update(existingMethod.id, {
                ...existingMethod,
                identifier: finalIdentifier,
                secret,
                otpGeneratedAt: new Date(),
                updatedAt: new Date(),
            });
            mfaMethod = await this.mfaRepository.findOneExtended({
                where: {
                    id: existingMethod.id,
                },
            });
        } else {
            mfaMethod = await this.mfaRepository.save({
                id: uuid(),
                userId,
                type,
                identifier: finalIdentifier,
                secret,
                status: MfaStatus.PENDING,
                failedAttempts: 0,
                isDefault: shouldBeDefault,
                otpGeneratedAt: new Date(),
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        }

        if (type === MfaType.TOTP) {
            return {
                id: String(mfaMethod?.id),
                type,
                otpAuthUri,
                secretKey: secret,
            };
        }

        return {
            id: String(mfaMethod?.id),
            type,
        };
    }

    /**
     * Verify an MFA method using the provided code
     */
    async verifyMfaMethod({ mfaMethodId, code }: VerifyMFAMethodPayload): Promise<boolean> {
        const mfa = await this.mfaRepository.findOneExtended({
            where: { id: mfaMethodId },
            include: ['secret'],
        });

        if (!mfa) {
            throw new NotFoundException('MFA method not found');
        }

        const { status, secret, type, lockedUntil, lastVerifiedAt, failedAttempts, otpGeneratedAt } = mfa;

        if (!secret && type !== MfaType.TOTP) {
            throw new ForbiddenException('Please request a code first');
        }

        if (status === MfaStatus.LOCKED) {
            if (lockedUntil && isAfter(lockedUntil, new Date())) {
                throw new ForbiddenException(
                    `MFA verification is locked due to too many failed attempts. Try again after ${lockedUntil.toISOString()}`,
                );
            } else {
                await this.mfaRepository.update(mfaMethodId, {
                    status: MfaStatus.ACTIVE,
                    failedAttempts: 0,
                    lockedUntil: null,
                });
            }
        }

        if (lastVerifiedAt) {
            const secondsSinceLastAttempt = differenceInSeconds(new Date(), lastVerifiedAt);
            if (secondsSinceLastAttempt < 5) {
                throw new ForbiddenException('Please wait before trying again');
            }
        }

        let isValid = false;

        try {
            switch (type) {
                case MfaType.TOTP:
                    isValid = authenticator.verify({
                        token: code,
                        secret: secret || '',
                    });
                    break;

                case MfaType.SMS:
                    if (!otpGeneratedAt) {
                        throw new BadRequestException('No active OTP found. Please request a new code.');
                    }

                    if (
                        isAfter(
                            new Date(),
                            addMinutes(otpGeneratedAt, this.configService.get<number>('SMS_OTP_VALIDITY_MINUTES', 10)),
                        )
                    ) {
                        await this.mfaRepository.update(mfaMethodId, { secret: null, otpGeneratedAt: null });
                        throw new BadRequestException('OTP code has expired. Please request a new one.');
                    }
                    isValid = await bcrypt.compare(code, secret || '');
                    break;

                default:
                    throw new BadRequestException(`Unsupported MFA method: ${String(type)}`);
            }

            if (isValid) {
                await this.mfaRepository.update(mfaMethodId, {
                    status: MfaStatus.ACTIVE,
                    otpGeneratedAt: null,
                    lastVerifiedAt: new Date(),
                    failedAttempts: 0,
                    lockedUntil: null,
                });

                return true;
            } else {
                const newFailedAttempts = (failedAttempts || 0) + 1;

                if (newFailedAttempts >= 5) {
                    await this.mfaRepository.update(mfaMethodId, {
                        status: MfaStatus.LOCKED,
                        failedAttempts: newFailedAttempts,
                        lockedUntil: addMinutes(new Date(), 30),
                        lastVerifiedAt: new Date(),
                    });

                    throw new ForbiddenException(
                        'Too many failed attempts. MFA verification has been locked for 30 minutes',
                    );
                } else {
                    await this.mfaRepository.update(mfaMethodId, {
                        failedAttempts: newFailedAttempts,
                        lastVerifiedAt: new Date(),
                    });

                    throw new BadRequestException(`Invalid code. ${5 - newFailedAttempts} attempts remaining.`);
                }
            }
        } catch (error) {
            if (error instanceof BadRequestException || error instanceof ForbiddenException) {
                throw error;
            }
            throw new BadRequestException('Error verifying MFA code');
        }
    }

    /**
     * Get all active MFA methods for a user
     */
    async getUserMfaMethods(userId: string): Promise<MfaEntity[]> {
        return this.mfaRepository.findAllExtended({
            where: {
                userId,
                status: MfaStatus.ACTIVE,
            },
        });
    }

    /**
     * Get challenge type by MFA type
     */
    public getChallengeType(mfaType: MfaType) {
        return this.mfaChallengeDeliveryMapping[mfaType];
    }

    /**
     * Generate a new OTP code for SMS or Email methods and send it to the user
     * This should be called during login process, not during setup
     */
    async generateAndSendOtp(mfaMethodId?: string): Promise<void> {
        if (!mfaMethodId) {
            return;
        }
        const mfaMethod = await this.mfaRepository.findOneExtended({
            where: { id: mfaMethodId },
        });

        if (!mfaMethod) {
            throw new NotFoundException('MFA method not found');
        }

        if (mfaMethod.type === MfaType.TOTP) {
            throw new BadRequestException(
                'Cannot generate OTP for TOTP method - it is generated by the authenticator app',
            );
        }

        let otp: string;
        if (mfaMethod.type === MfaType.SMS) {
            otp = this.helpersService.generateNumericOtp(6);
        } else {
            throw new BadRequestException(`Unsupported MFA method: ${String(mfaMethod.type)}`);
        }

        const hashedOtp = await bcrypt.hash(otp, 10);
        await this.mfaRepository.update(mfaMethodId, { secret: hashedOtp, otpGeneratedAt: new Date() });

        if (mfaMethod.type === MfaType.SMS) {
            console.log(`SMS OTP for ${mfaMethod.identifier}: ${otp}`);
        }
    }

    /**
     * Verify OTP
     */
    public async verifyOTP({ userId, token, code, req }: OtpVerifyPayloadInterface): Promise<ChallengeOutput> {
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

        if (!incomingPayload.mfaMethodId) {
            throw new BadRequestException('Missing MFA method id.');
        }

        const isMfaVerified = await this.verifyMfaMethod({ mfaMethodId: incomingPayload.mfaMethodId, code });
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
            this.configService.get<string>('AUTH_SESSION_TOKEN_EXPIRATION') || '10m',
        );

        return {
            authChallengeToken,
            challenge,
        };
    }
}

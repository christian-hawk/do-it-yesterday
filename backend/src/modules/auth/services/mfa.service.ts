import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JWTService } from '@qc/modules/common';
import { UserService } from '@qc/modules/users';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { addMinutes, differenceInSeconds, isAfter } from 'date-fns';
import { authenticator } from 'otplib';
import { v4 as uuid } from 'uuid';
import { MfaEntity } from '../entities';
import { ChallengeDelivery, MfaStatus, MfaType } from '../enums';
import { MfaResetPayload, MfaSetupPayload, MfaVerifyPayload } from '../interfaces/mfa.interface';
import { MfaRepository } from '../repositories/mfa.repository';

@Injectable()
export class MfaService {
    private readonly totpOptions: Parameters<typeof authenticator.create>[0];
    private readonly mfaChallengeDeliveryMapping = {
        [MfaType.SMS]: ChallengeDelivery.SMS,
        [MfaType.EMAIL]: ChallengeDelivery.EMAIL,
        [MfaType.TOTP]: ChallengeDelivery.TOTP,
    };

    constructor(
        private readonly mfaRepository: MfaRepository,
        private readonly usersService: UserService,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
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
    async setupMfaMethod({ userId, type, identifier }: MfaSetupPayload): Promise<{
        id: string;
        type: MfaType;
        otpAuthUri?: string;
        secretKey?: string;
    }> {
        const user = await this.usersService.findById(userId);
        if (!user) {
            throw new NotFoundException('User not found');
        }

        const existingMethod = await this.mfaRepository.findOneExtended({
            where: {
                userId,
                type,
                status: MfaStatus.ACTIVE,
            },
        });

        if (existingMethod) {
            throw new ConflictException(`MFA method of type ${type} is already set up for this user`);
        }

        let secret: string;
        let finalIdentifier: string;

        switch (type) {
            case MfaType.TOTP:
                secret = authenticator.generateSecret();
                finalIdentifier = 'totp';
                break;

            case MfaType.SMS:
                if (!identifier) {
                    throw new BadRequestException('Phone number is required for SMS MFA');
                }

                if (!identifier.match(/^\+[1-9]\d{1,14}$/)) {
                    throw new BadRequestException('Invalid phone number format. Must start with + and country code');
                }

                finalIdentifier = identifier;
                secret = crypto.randomBytes(20).toString('hex');
                break;

            case MfaType.EMAIL:
                finalIdentifier = identifier || user.email;

                if (!finalIdentifier.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
                    throw new BadRequestException('Invalid email format');
                }

                secret = crypto.randomBytes(20).toString('hex');
                break;

            default:
                throw new BadRequestException(`Unsupported MFA method: ${String(type)}`);
        }

        const mfaMethod = await this.mfaRepository.save({
            id: uuid(),
            userId,
            type,
            identifier: finalIdentifier,
            secret,
            status: type === MfaType.TOTP ? MfaStatus.PENDING : MfaStatus.ACTIVE,
            failedAttempts: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
        });

        if (type === MfaType.TOTP) {
            const appName = this.configService.get<string>('APP_NAME', 'QC App');
            const otpAuthUri = authenticator.keyuri(user.email, appName, secret);

            return {
                id: mfaMethod.id,
                type,
                otpAuthUri,
                secretKey: secret,
            };
        } else if (type === MfaType.SMS) {
            const otp = this.generateNumericOtp(6);

            const hashedOtp = await bcrypt.hash(otp, 10);
            await this.mfaRepository.update(mfaMethod.id, { secret: hashedOtp });

            console.log(`SMS OTP for ${finalIdentifier}: ${otp}`);

            return {
                id: mfaMethod.id,
                type,
            };
        } else if (type === MfaType.EMAIL) {
            const otp = this.generateAlphanumericOtp(8);

            const hashedOtp = await bcrypt.hash(otp, 10);
            await this.mfaRepository.update(mfaMethod.id, { secret: hashedOtp });

            console.log(`Email OTP for ${finalIdentifier}: ${otp}`);

            return {
                id: mfaMethod.id,
                type,
            };
        }

        return {
            id: mfaMethod.id,
            type,
        };
    }

    /**
     * Verify an MFA method using the provided code
     */
    async verifyMfaMethod({ mfaMethodId, code }: MfaVerifyPayload): Promise<boolean> {
        // Get the MFA method with secret included
        const mfa = await this.mfaRepository.findOneExtended({
            where: { id: mfaMethodId },
            include: ['secret'],
        });

        if (!mfa) {
            throw new NotFoundException('MFA method not found');
        }

        const { status, secret, type, lockedUntil, lastVerifiedAt, failedAttempts } = mfa;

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
                        secret,
                    });
                    break;

                case MfaType.SMS:
                case MfaType.EMAIL:
                    isValid = await bcrypt.compare(code, secret);
                    break;

                default:
                    throw new BadRequestException(`Unsupported MFA method: ${String(type)}`);
            }

            if (isValid) {
                await this.mfaRepository.update(mfaMethodId, {
                    status: MfaStatus.ACTIVE,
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
     * Reset a user's MFA configuration (admin function)
     */
    async resetUserMfa({ userId, reason }: MfaResetPayload): Promise<void> {
        const user = await this.usersService.findById(userId);
        if (!user) {
            throw new NotFoundException('User not found');
        }

        const mfaMethods = await this.mfaRepository.find({
            where: { userId },
        });

        if (mfaMethods.length === 0) {
            throw new NotFoundException('No MFA methods found for this user');
        }

        await Promise.all(mfaMethods.map((method) => this.mfaRepository.delete(method.id)));

        console.log(`MFA reset for user ${userId}. Reason: ${reason}`);
        console.log(`Notification sent to ${user.email} about MFA reset`);
    }

    /**
     * Check if a user has any active MFA methods
     */
    async hasActiveMfaMethods(userId: string): Promise<boolean> {
        const count = await this.mfaRepository.count({
            where: {
                userId,
                status: MfaStatus.ACTIVE,
            },
        });
        return count > 0;
    }

    /**
     * Generate a random numeric OTP of specified length
     */
    private generateNumericOtp(length: number): string {
        const digits = '0123456789';
        let otp = '';
        for (let i = 0; i < length; i++) {
            otp += digits[Math.floor(Math.random() * 10)];
        }
        return otp;
    }

    /**
     * Generate a random alphanumeric OTP of specified length
     */
    private generateAlphanumericOtp(length: number): string {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let otp = '';
        for (let i = 0; i < length; i++) {
            otp += chars[Math.floor(Math.random() * chars.length)];
        }
        return otp;
    }

    public getChallengeType(mfaType: MfaType) {
        if (!mfaType) {
            return null;
        }
        return this.mfaChallengeDeliveryMapping[mfaType];
    }

    /**
     * Generate a new OTP code for SMS or Email methods and send it to the user
     * This should be called during login process, not during setup
     */
    async generateAndSendOtp(mfaMethodId: string): Promise<void> {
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
            otp = this.generateNumericOtp(6);
        } else if (mfaMethod.type === MfaType.EMAIL) {
            otp = this.generateAlphanumericOtp(8);
        } else {
            throw new BadRequestException(`Unsupported MFA method: ${String(mfaMethod.type)}`);
        }

        const hashedOtp = await bcrypt.hash(otp, 10);
        await this.mfaRepository.update(mfaMethodId, { secret: hashedOtp });

        if (mfaMethod.type === MfaType.SMS) {
            console.log(`SMS OTP for ${mfaMethod.identifier}: ${otp}`);
        } else if (mfaMethod.type === MfaType.EMAIL) {
            console.log(`Email OTP for ${mfaMethod.identifier}: ${otp}`);
        }
    }
}

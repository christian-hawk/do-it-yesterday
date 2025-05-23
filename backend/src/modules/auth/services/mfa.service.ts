import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HelpersService, PaginatedResult } from '@qc/modules/common';
import { EventsService } from '@qc/modules/events/events.service';
import { UserService } from '@qc/modules/users';
import { MfaStatus, MfaType } from '@qc/shared/enums';
import * as bcrypt from 'bcrypt';
import { addMinutes, differenceInSeconds, isAfter } from 'date-fns';
import { authenticator } from 'otplib';
import { ConfigKey } from 'src/core/enums';
import { v4 as uuid } from 'uuid';
import { MfaEntity } from '../entities';
import { MfaSetupPayload, VerifyMFAMethodPayload } from '../interfaces';
import { MfaRepository } from '../repositories/mfa.repository';
import { AuthLogService } from './auth-log.service';
import { Request } from 'express';

@Injectable()
export class MfaService {
    private readonly totpOptions: Parameters<typeof authenticator.create>[0];

    constructor(
        private readonly mfaRepository: MfaRepository,
        private readonly userService: UserService,
        private readonly configService: ConfigService,
        private readonly helpersService: HelpersService,
        private readonly authLogService: AuthLogService,
        private readonly eventsService: EventsService,
    ) {
        this.totpOptions = {
            digits: 6,
            step: 30,
            window: 1,
        };

        authenticator.options = this.totpOptions;
    }

    private checkMfaMethodLimit(existingMethods: MfaEntity[], type: MfaType) {
        if (!existingMethods.length) return;

        const activeMethodsByType = existingMethods
            .filter((method) => method.status !== MfaStatus.PENDING)
            .reduce(
                (
                    acc: {
                        [key: string]: number;
                    },
                    method,
                ) => {
                    acc[method.type] = (acc[method.type] || 0) + 1;
                    return acc;
                },
                {},
            );

        const methodLimits = {
            [MfaType.TOTP]: 1,
            [MfaType.SMS]: this.configService.get<number>(ConfigKey.USER_MAX_SMS_MFA_METHODS, 3),
        };

        if (activeMethodsByType[type] >= methodLimits[type]) {
            throw new ConflictException(
                `Maximum number of MFA methods of type ${type} is already set up for this user`,
            );
        }
    }

    /**
     * Setup a new MFA method for a user
     */
    async setupMfaMethod({ userId, type, identifier, isDefault }: MfaSetupPayload): Promise<{
        id: string;
        type: MfaType;
        otpAuthUri?: string;
        secretKey?: string;
        identifier?: string;
    } | null> {
        const user = await this.userService.findById(userId);
        if (!user) {
            throw new NotFoundException('User not found');
        }

        const existingMethods = await this.mfaRepository.findAllExtended({
            where: {
                userId,
            },
        });
        this.checkMfaMethodLimit(existingMethods, type);

        const existingMethod = existingMethods.filter(
            (mfaMethod) => mfaMethod.type === type && mfaMethod.identifier === identifier,
        )[0];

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
                    this.configService.get<string>(ConfigKey.APP_NAME, 'QC App'),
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
                this.eventsService.sendEvent({
                    data: `SMS OTP for ${finalIdentifier}: ${otp}`,
                });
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
            identifier: mfaMethod?.identifier,
        };
    }

    /**
     * Verify an MFA method using the provided code
     */
    async verifyMfaMethod({ mfaMethodId, code, req }: VerifyMFAMethodPayload): Promise<boolean> {
        const mfa = await this.mfaRepository.findOneExtended({
            where: { id: mfaMethodId },
            include: ['secret'],
        });

        if (!mfa) {
            throw new NotFoundException('MFA method not found');
        }
        const { userId, status, secret, type, lockedUntil, lastVerifiedAt, failedAttempts, otpGeneratedAt } = mfa;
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
                            addMinutes(
                                otpGeneratedAt,
                                this.configService.get<number>(ConfigKey.SMS_OTP_VALIDITY_MINUTES, 10),
                            ),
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
                if (req && userId) {
                    await this.authLogService.logInvalidMfaCode(userId, req);
                }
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
    async getUserMfaMethods(userId: string, page = 1, limit = 10): Promise<PaginatedResult<MfaEntity>> {
        const offset = (page - 1) * limit;
        const [mfaMethods, totalCount] = await this.mfaRepository.findAndCountExtended({
            where: { userId, status: MfaStatus.ACTIVE },
            orderBy: { field: 'createdAt', direction: 'DESC' },
            limit,
            offset,
        });
        return {
            items: mfaMethods,
            meta: {
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: page,
                limit,
            },
        };
    }

    /**
     * Get default MFA method for a user
     */
    async getUserDefaultMfaMethod(userId: string): Promise<MfaEntity | null> {
        return this.mfaRepository.findOne({
            where: { userId, isDefault: true },
        });
    }

    /**
     * Generate a new OTP code for SMS methods and send it to the user
     * This should be called during login process, not during setup
     */
    async generateAndSendOtp(mfaMethodId?: string): Promise<void> {
        if (!mfaMethodId) {
            return;
        }
        const mfaMethod = await this.mfaRepository.findOneExtended({
            where: { id: mfaMethodId },
        });

        if (!mfaMethod || mfaMethod.status !== MfaStatus.ACTIVE) {
            throw new NotFoundException('Invalid MFA method');
        }

        if (mfaMethod.type === MfaType.TOTP) {
            throw new BadRequestException(
                'Cannot generate OTP for TOTP method - it is generated by the authenticator app',
            );
        }

        if (mfaMethod.otpGeneratedAt) {
            const secondsSinceLastAttempt = differenceInSeconds(new Date(), mfaMethod.otpGeneratedAt);
            if (secondsSinceLastAttempt < 60) {
                throw new ForbiddenException('Please wait before trying again');
            }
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
            this.eventsService.sendEvent({
                data: `SMS OTP for ${mfaMethod.identifier}: ${otp}`,
            });
            console.log(`SMS OTP for ${mfaMethod.identifier}: ${otp}`);
        }
    }

    async findById(mfaMethodId: string): Promise<MfaEntity | null> {
        return this.mfaRepository.findOneBy({ id: mfaMethodId });
    }
}

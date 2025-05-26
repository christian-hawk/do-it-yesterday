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
import { Not } from 'typeorm';

@Injectable()
export class MfaService {
    private readonly totpOptions: Parameters<typeof authenticator.create>[0];

    constructor(
        private readonly userService: UserService,
        private readonly mfaRepository: MfaRepository,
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

    /**
     * Checks if the user has reached the maximum number of MFA methods for a specific type.
     * Enforces limits on TOTP (1 max) and SMS (configurable max) methods.
     *
     * @param existingMethods - Array of existing MFA methods for the user
     * @param type - The type of MFA method being added
     * @throws {ConflictException} When the maximum number of methods for the type is exceeded
     */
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
     * Sets up a new MFA method for a user.
     * Validates limits, generates secrets/codes, and creates the MFA method record.
     *
     * @param payload - Configuration for the new MFA method
     * @param payload.userId - The user's unique identifier
     * @param payload.type - The type of MFA method (TOTP or SMS)
     * @param payload.identifier - Phone number for SMS or undefined for TOTP
     * @param payload.isDefault - Whether this should be the default MFA method
     * @returns Promise containing the created MFA method details including secrets/URIs
     * @throws {NotFoundException} When user is not found
     * @throws {ConflictException} When maximum MFA methods limit is reached
     * @throws {BadRequestException} When invalid parameters are provided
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

        const existingMethod = existingMethods.filter((mfaMethod) => {
            return mfaMethod.type === type && mfaMethod.identifier === (identifier || 'totp');
        })[0];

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
     * Verifies an MFA method using the provided code.
     * Handles both TOTP and SMS verification with rate limiting and lockout protection.
     *
     * @param payload - Verification details
     * @param payload.mfaMethodId - The ID of the MFA method to verify
     * @param payload.code - The verification code entered by the user
     * @param payload.req - Express request object for logging purposes
     * @returns Promise that resolves to true if verification succeeds
     * @throws {NotFoundException} When MFA method is not found
     * @throws {ForbiddenException} When method is locked, rate limited, or verification fails
     * @throws {BadRequestException} When code is invalid or expired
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
     * Retrieves all active MFA methods for a user with pagination.
     * Only returns methods with ACTIVE status, ordered by creation date.
     *
     * @param userId - The user's unique identifier
     * @param page - Page number for pagination (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise containing paginated list of active MFA methods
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
     * Retrieves the default MFA method for a user.
     * Returns the MFA method marked as default for authentication challenges.
     *
     * @param userId - The user's unique identifier
     * @returns Promise containing the default MFA method or null if none exists
     */
    async getUserDefaultMfaMethod(userId: string): Promise<MfaEntity | null> {
        return this.mfaRepository.findOne({
            where: { userId, isDefault: true },
        });
    }

    /**
     * Deletes an MFA method after verifying with a valid OTP code.
     * The OTP code is verified against a specific MFA method (not necessarily the one being deleted).
     *
     * @param userId - The user's unique identifier
     * @param mfaMethodId - The ID of the MFA method to delete
     * @param verificationMethodId - The ID of the MFA method to use for verification
     * @param code - The verification code entered by the user
     * @param req - Express request object for logging purposes
     * @returns Promise that resolves to true if deletion succeeds
     * @throws {NotFoundException} When MFA method is not found
     * @throws {ForbiddenException} When method is default or when verification fails
     */
    async deleteMfaMethod({
        userId,
        mfaMethodId,
        verificationMethodId,
        code,
        req,
    }: {
        userId: string;
        mfaMethodId: string;
        verificationMethodId: string;
        code: string;
        req?: Request;
    }): Promise<boolean> {
        const mfaToDelete = await this.mfaRepository.findOneBy({ id: mfaMethodId, userId });

        if (!mfaToDelete) {
            throw new NotFoundException('MFA method not found');
        }

        if (mfaToDelete.isDefault) {
            throw new ForbiddenException('Cannot delete default MFA method');
        }

        const isVerified = await this.verifyMfaMethod({
            mfaMethodId: verificationMethodId,
            code,
            req,
        });

        if (isVerified) {
            await this.mfaRepository.delete(mfaMethodId);
            return true;
        }

        return false;
    }

    /**
     * Generates and sends a new OTP code for SMS-based MFA methods.
     * Used during the login process when a fresh OTP is needed.
     *
     * @param mfaMethodId - The ID of the MFA method to generate OTP for
     * @throws {NotFoundException} When MFA method is not found or not active
     * @throws {BadRequestException} When called on TOTP method or unsupported type
     * @throws {ForbiddenException} When rate limited (less than 60 seconds since last OTP)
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

    /**
     * Finds an MFA method by its ID.
     *
     * @param mfaMethodId - The unique identifier of the MFA method
     * @returns Promise containing the MFA method or null if not found
     */
    async findById(mfaMethodId: string): Promise<MfaEntity | null> {
        return this.mfaRepository.findOneBy({ id: mfaMethodId });
    }

    /**
     * Sets an MFA method as the default method for a user after verifying with OTP code.
     * Ensures only one method can be the default at a time.
     *
     * @param userId - The user's unique identifier
     * @param mfaMethodId - The ID of the MFA method to set as default
     * @param code - The verification code entered by the user
     * @param req - Express request object for logging purposes
     * @returns Promise that resolves to true if operation succeeds
     * @throws {NotFoundException} When MFA method is not found
     * @throws {BadRequestException} When method is not active or verification fails
     */
    async setDefaultMfaMethod({
        userId,
        mfaMethodId,
        code,
        req,
    }: {
        userId: string;
        mfaMethodId: string;
        code: string;
        req?: Request;
    }): Promise<boolean> {
        const mfaMethod = await this.mfaRepository.findOneBy({ id: mfaMethodId, userId });
        if (!mfaMethod) {
            throw new NotFoundException('MFA method not found');
        }
        if (mfaMethod.status !== MfaStatus.ACTIVE) {
            throw new BadRequestException('Cannot set non-active MFA method as default');
        }
        if (mfaMethod.isDefault) {
            return true;
        }
        const verified = await this.verifyMfaMethod({
            mfaMethodId,
            code,
            req,
        });
        if (!verified) {
            return false;
        }
        return this.mfaRepository.manager.transaction(async (transactionalEntityManager) => {
            const currentDefault = await transactionalEntityManager.findOne(MfaEntity, {
                where: { userId, isDefault: true },
            });
            if (currentDefault) {
                await transactionalEntityManager.update(MfaEntity, { id: currentDefault.id }, { isDefault: false });
            }
            await transactionalEntityManager.update(MfaEntity, { id: mfaMethodId }, { isDefault: true });
            return true;
        });
    }
}

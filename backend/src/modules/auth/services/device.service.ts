import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { DeviceEntity } from '@qc/modules/auth/entities';
import { HelpersService, JWTService, PaginatedResult } from '@qc/modules/common';
import { EventsService } from '@qc/modules/events/events.service';
import { DeviceStatus } from '@qc/shared/enums';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { Request } from 'express';
import { v4 as uuid } from 'uuid';
import {
    AuthChallengeTokenPayload,
    ChallengeOutput,
    DeviceCreateOutput,
    DeviceCreatePayload,
    DeviceDetectionResult,
    DeviceFindExistingPayload,
    DeviceVerifyPayload,
} from '../interfaces';
import { DeviceRepository } from '../repositories/device.repository';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DeviceVerifiedEvent } from '../events/device-verified.event';
import { AuthLogService } from './auth-log.service';
import { UserAgentService } from './user-agent.service';

@Injectable()
export class DeviceService {
    constructor(
        private readonly deviceRepository: DeviceRepository,
        private readonly userAgentService: UserAgentService,
        private readonly helpersService: HelpersService,
        private readonly jwtService: JWTService,
        private readonly eventEmitter: EventEmitter2,
        private readonly authLogService: AuthLogService,
        private readonly eventsService: EventsService,
    ) {}

    /**
     * Finds an existing trusted device by user ID and signature
     */
    private async findExistingDevice({ userId, deviceSignature, deviceStatus }: DeviceFindExistingPayload) {
        const baseCondition = {
            userId,
            status: DeviceStatus.TRUSTED,
        };

        if (deviceStatus) {
            baseCondition.status = deviceStatus;
        }

        const conditions: {
            userId: string;
            status: DeviceStatus;
            ipAddress?: string;
            fingerprint?: string;
        }[] = [];

        const primaryCondition = { ...baseCondition };
        if (deviceSignature.identifierType === 'fingerprint') {
            primaryCondition['fingerprint'] = deviceSignature.value;
        } else if (deviceSignature.identifierType === 'userAgent') {
            primaryCondition['name'] = deviceSignature.value;
        } else {
            primaryCondition['ipAddress'] = deviceSignature.value;
        }

        if (Object.keys(primaryCondition).length > 2) {
            conditions.push(primaryCondition);
        }

        if (conditions.length === 0) {
            const devices = await this.deviceRepository.findAllExtended({
                where: baseCondition,
                include: ['verificationCode'],
            });

            if (deviceSignature.identifierType === 'userAgent' && deviceSignature.fullUserAgent) {
                const userAgent = await this.userAgentService.findOrCreateUserAgent(deviceSignature.fullUserAgent);

                if (userAgent) {
                    const matchingDevice = devices.find((device) => device.userAgentId === userAgent.id);
                    if (matchingDevice) {
                        return matchingDevice;
                    }
                }
            }

            return null;
        }

        for (const condition of conditions) {
            const device = await this.deviceRepository.findOneExtended({
                where: condition,
                include: ['verificationCode'],
            });

            if (device) {
                return device;
            }
        }

        return null;
    }

    /**
     * Creates a new device in pending status
     */
    async createDevice({
        userId,
        userAgent,
        ipAddress,
        fingerprint,
        deviceSignature,
    }: DeviceCreatePayload): Promise<DeviceCreateOutput> {
        const verificationCode = this.helpersService.generateNumericOtp(8);
        const fingerprintValue =
            deviceSignature.identifierType === 'fingerprint'
                ? deviceSignature.value
                : fingerprint || `generated-${crypto.randomBytes(8).toString('hex')}`;

        const userAgentEntity = await this.userAgentService.findOrCreateUserAgent(userAgent);

        const existingPendingDevice = await this.deviceRepository.findOneExtended({
            where: {
                userId,
                status: DeviceStatus.PENDING,
                userAgentId: userAgentEntity.id,
                ipAddress,
            },
        });

        if (existingPendingDevice) {
            await this.deviceRepository.update(existingPendingDevice.id, {
                verificationCode: await bcrypt.hash(verificationCode, 10),
            });
            console.log('verificationCode', verificationCode);
            return {
                deviceId: existingPendingDevice.id,
                verificationCode,
            };
        }

        const now = new Date();

        const newDevice = await this.deviceRepository.save({
            id: uuid(),
            userId,
            userAgentId: userAgentEntity.id,
            fingerprint: fingerprintValue,
            ipAddress,
            status: DeviceStatus.PENDING,
            verificationCode: await bcrypt.hash(verificationCode, 10),
            lastLoginAt: now,
            createdAt: now,
            updatedAt: now,
        });
        this.eventsService.sendEvent({
            data: `New device detected for user ${userId}. Verification required. Verification code: ${verificationCode}`,
        });
        console.log(
            `New device detected for user ${userId}. Verification required. Verification code: ${verificationCode}`,
        );
        console.log(`Using ${deviceSignature.identifierType} as device identifier: ${deviceSignature.value}`);

        return {
            deviceId: newDevice.id,
            verificationCode,
        };
    }

    /**
     * Verifies a device using the provided verification code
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

        const device = await this.findExistingDevice({
            userId,
            deviceSignature: this.userAgentService.createDeviceSignature(req),
            deviceStatus: DeviceStatus.PENDING,
        });

        if (!device || !device.verificationCode) {
            throw new NotFoundException('No pending device verification found.');
        }

        const isValid = await bcrypt.compare(code, device.verificationCode);
        if (!isValid) {
            if (req) {
                await this.authLogService.logInvalidDeviceVerification(userId, req);
            }
            throw new BadRequestException('Invalid verification code.');
        }

        await this.deviceRepository.update(device.id, {
            status: DeviceStatus.TRUSTED,
            verificationCode: null,
            lastLoginAt: new Date(),
        });

        return new Promise<ChallengeOutput>((resolve, reject) => {
            const eventPayloadForChallenge = { ...incomingPayload };
            delete eventPayloadForChallenge.exp;
            delete eventPayloadForChallenge.iat;

            this.eventEmitter.emit(
                'auth.device.verified',
                new DeviceVerifiedEvent(userId, eventPayloadForChallenge, req, resolve, reject),
            );
        });
    }

    /**
     * Gets a list of user devices with pagination
     */
    async getUserDevices(userId: string, page = 1, limit = 10): Promise<PaginatedResult<DeviceEntity>> {
        const offset = (page - 1) * limit;

        const [devices, totalCount] = await this.deviceRepository.findAndCountExtended({
            where: { userId },
            orderBy: { field: 'lastLoginAt', direction: 'DESC' },
            limit,
            offset,
            relations: ['userAgent'],
        });

        return {
            items: devices,
            meta: {
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: page,
                limit,
            },
        };
    }

    /**
     * Removes a device
     */
    async removeDevice(userId: string, deviceId: string): Promise<boolean> {
        const device = await this.deviceRepository.findOneExtended({
            where: { id: deviceId, userId },
        });

        if (!device) {
            throw new NotFoundException('Device not found');
        }

        await this.deviceRepository.delete(deviceId);
        return true;
    }

    public async handleDeviceVerification(userId: string, req: Request): Promise<DeviceDetectionResult | null> {
        if (!req) {
            return null;
        }

        const userAgent = req.headers['user-agent'] || 'Unknown';
        const ipAddress = req.ip || '0.0.0.0';
        const fingerprint = (req.headers['x-device-fingerprint'] as string) || 'unknown';
        const deviceSignature = this.userAgentService.createDeviceSignature(req);
        const existingDevice = await this.findExistingDevice({ userId, deviceSignature });

        if (existingDevice) {
            await this.deviceRepository.update(existingDevice.id, {
                lastLoginAt: new Date(),
                ipAddress,
            });
            return {
                deviceId: existingDevice.id,
                isNewDevice: false,
                verificationCode: null,
            };
        }

        const newDevice = await this.createDevice({ userId, userAgent, ipAddress, fingerprint, deviceSignature });

        return {
            deviceId: newDevice.deviceId,
            isNewDevice: true,
            verificationCode: newDevice.verificationCode,
        };
    }
}

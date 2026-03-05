import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeviceEntity } from '@qc/modules/auth/entities';
import { HelpersService, PaginatedResult } from '@qc/modules/common';
import { LoopsService } from '@qc/modules/notifications';
import { UserService } from '@qc/modules/users';
import { DeviceStatus } from '@qc/shared/enums';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { Request } from 'express';
import { v4 as uuid } from 'uuid';
import { ConfigKey } from 'src/core/enums';
import {
    DeviceCreateOutput,
    DeviceCreatePayload,
    DeviceDetectionResult,
    DeviceFindExistingPayload,
} from '../interfaces';
import { DeviceRepository } from '../repositories/device.repository';
import { UserAgentService } from './user-agent.service';

@Injectable()
export class DeviceService {
    constructor(
        private readonly deviceRepository: DeviceRepository,
        private readonly userAgentService: UserAgentService,
        private readonly helpersService: HelpersService,
        private readonly loopsService: LoopsService,
        @Inject(forwardRef(() => UserService))
        private readonly userService: UserService,
        private readonly configService: ConfigService,
    ) {}

    /**
     * Finds an existing device by user ID and request information.
     * Searches for trusted devices using various identifiers like fingerprint, user agent, or IP.
     *
     * @param params - Device search parameters
     * @param params.userId - The user's unique identifier
     * @param params.deviceStatus - Optional device status filter
     * @param params.req - Express request object containing device information
     * @returns Promise containing the found device or null if not found
     */
    public async findExistingDevice({ userId, deviceStatus, req }: DeviceFindExistingPayload) {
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

        const deviceSignature = this.userAgentService.createDeviceSignature(req);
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
     * Creates a new device in pending status.
     * Generates a verification code and stores device information for verification.
     *
     * @param payload - Device creation parameters
     * @param payload.userId - The user's unique identifier
     * @param payload.userAgent - The user agent string from the request
     * @param payload.ipAddress - The IP address of the device
     * @param payload.fingerprint - Optional device fingerprint
     * @param payload.deviceSignature - Device signature information
     * @returns Promise containing the created device ID and verification code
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

        const user = await this.userService.findById(userId);
        if (!user) {
            throw new NotFoundException('User not found');
        }

        if (existingPendingDevice) {
            await this.deviceRepository.update(existingPendingDevice.id, {
                verificationCode: await bcrypt.hash(verificationCode, 10),
            });

            const templateId = this.configService.get<string>(ConfigKey.LOOPS_DEVICE_VERIFICATION_TEMPLATE_ID) || '';
            await this.loopsService.sendTransactionalEmail(templateId, user.email, {
                verificationCode,
            });

            return {
                deviceId: existingPendingDevice.id,
                verificationCode,
            };
        }

        // Check if a device with this fingerprint already exists (any user/status)
        // to avoid duplicate key violation on the unique fingerprint constraint
        const existingByFingerprint = await this.deviceRepository.findOneExtended({
            where: { fingerprint: fingerprintValue },
        });

        if (existingByFingerprint) {
            const hashedCode = await bcrypt.hash(verificationCode, 10);
            await this.deviceRepository.update(existingByFingerprint.id, {
                userId,
                userAgentId: userAgentEntity.id,
                ipAddress,
                status: DeviceStatus.PENDING,
                verificationCode: hashedCode,
                lastLoginAt: new Date(),
                updatedAt: new Date(),
            });

            const templateId = this.configService.get<string>(ConfigKey.LOOPS_DEVICE_VERIFICATION_TEMPLATE_ID) || '';
            await this.loopsService.sendTransactionalEmail(templateId, user.email, {
                verificationCode,
            });

            return {
                deviceId: existingByFingerprint.id,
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

        const templateId = this.configService.get<string>(ConfigKey.LOOPS_DEVICE_VERIFICATION_TEMPLATE_ID) || '';
        await this.loopsService.sendTransactionalEmail(templateId, user.email, {
            verificationCode,
        });

        return {
            deviceId: newDevice.id,
            verificationCode,
        };
    }

    /**
     * Marks a device as trusted after successful verification.
     * Updates device status and clears the verification code.
     *
     * @param deviceId - The unique identifier of the device to trust
     * @returns Promise that resolves when the device is marked as trusted
     * @throws {NotFoundException} When device ID is not provided or device not found
     */
    async markDeviceTrusted(deviceId?: string): Promise<void> {
        if (!deviceId) {
            throw new NotFoundException('No device id provided');
        }
        const device = await this.deviceRepository.findOneExtended({
            where: {
                id: deviceId,
            },
        });
        if (!device || !device.verificationCode) {
            throw new NotFoundException('No pending device verification found.');
        }
        await this.deviceRepository.update(device.id, {
            status: DeviceStatus.TRUSTED,
            verificationCode: null,
            lastLoginAt: new Date(),
        });
    }

    /**
     * Retrieves a paginated list of user devices.
     * Returns devices ordered by last login date with user agent information.
     *
     * @param userId - The user's unique identifier
     * @param page - Page number for pagination (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise containing paginated list of user devices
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
     * Removes a device from the user's trusted devices list.
     *
     * @param userId - The user's unique identifier
     * @param deviceId - The unique identifier of the device to remove
     * @returns Promise that resolves to true when device is successfully removed
     * @throws {NotFoundException} When device is not found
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

    /**
     * Handles device verification during the authentication process.
     * Checks for existing trusted devices or creates a new pending device.
     *
     * @param userId - The user's unique identifier
     * @param req - Express request object containing device information
     * @returns Promise containing device detection result or null if request is invalid
     */
    public async handleDeviceVerification(userId: string, req: Request): Promise<DeviceDetectionResult | null> {
        if (!req) {
            return null;
        }

        const userAgent = req.headers['user-agent'] || 'Unknown';
        const ipAddress = req.ip || '0.0.0.0';
        const fingerprint = (req.headers['x-device-fingerprint'] as string) || 'unknown';
        const deviceSignature = this.userAgentService.createDeviceSignature(req);
        const existingDevice = await this.findExistingDevice({ userId, req });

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

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { UserService } from '@qc/modules/users';
import { UAParser } from 'ua-parser-js';
import { v4 as uuid } from 'uuid';
import * as crypto from 'crypto';
import { DeviceRepository } from '../repositories/device.repository';
import { DeviceStatus } from '../enums';
import { DeviceDetectionPayload, DeviceVerifyPayload } from '../interfaces/device.interface';

@Injectable()
export class DeviceService {
    constructor(
        private readonly deviceRepository: DeviceRepository,
        private readonly usersService: UserService,
    ) {}

    async detectDevice({ userId, userAgent, ipAddress, fingerprint }: DeviceDetectionPayload): Promise<{
        deviceId: string;
        isNewDevice: boolean;
        verificationToken: string | null;
    }> {
        const deviceSignature = this.createDeviceSignature(userAgent, ipAddress, fingerprint);

        const existingDevice = await this.findExistingTrustedDevice(userId, deviceSignature);

        if (existingDevice) {
            await this.updateExistingDevice(existingDevice.id, ipAddress);
            return {
                deviceId: existingDevice.id,
                isNewDevice: false,
                verificationToken: null,
            };
        }

        return this.createNewDevice(userId, userAgent, ipAddress, fingerprint, deviceSignature);
    }

    async verifyDevice({ token }: DeviceVerifyPayload): Promise<boolean> {
        const device = await this.deviceRepository.findOneExtended({
            where: { verificationToken: token },
            include: ['verificationToken'],
        });

        if (!device || !device.verificationToken) {
            throw new BadRequestException('Invalid or expired verification token');
        }

        await this.deviceRepository.update(device.id, {
            status: DeviceStatus.TRUSTED,
            verificationToken: null,
        });

        const user = await this.usersService.findById(device.userId);
        if (user) {
            console.log(`Device verified for user ${user.email}`);
        }

        return true;
    }

    async getUserDevices(
        userId: string,
        page = 1,
        limit = 10,
    ): Promise<{
        items: any[];
        meta: {
            totalCount: number;
            totalPages: number;
            currentPage: number;
            limit: number;
        };
    }> {
        const offset = (page - 1) * limit;

        const [devices, totalCount] = await this.deviceRepository.findAndCountExtended({
            where: { userId },
            orderBy: { field: 'lastLoginAt', direction: 'DESC' },
            limit,
            offset,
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

    private createDeviceSignature(
        userAgent: string,
        ipAddress: string,
        fingerprint?: string,
    ): {
        identifierType: 'fingerprint' | 'userAgent' | 'ipAddress';
        value: string;
        normalizedUserAgent?: string;
    } {
        const normalizedUserAgent = this.normalizeUserAgent(userAgent);

        if (fingerprint && fingerprint !== 'unknown') {
            return {
                identifierType: 'fingerprint',
                value: fingerprint,
                normalizedUserAgent,
            };
        }

        if (userAgent && userAgent !== 'Unknown') {
            return {
                identifierType: 'userAgent',
                value: normalizedUserAgent,
                normalizedUserAgent,
            };
        }

        return {
            identifierType: 'ipAddress',
            value: ipAddress,
            normalizedUserAgent,
        };
    }

    private async findExistingTrustedDevice(
        userId: string,
        deviceSignature: {
            identifierType: 'fingerprint' | 'userAgent' | 'ipAddress';
            value: string;
            normalizedUserAgent?: string;
        },
    ) {
        const baseCondition = {
            userId,
            status: DeviceStatus.TRUSTED,
        };

        const conditions: {
            userId: string;
            status: DeviceStatus;
            ipAddress?: string;
        }[] = [];

        const primaryCondition = { ...baseCondition };
        if (deviceSignature.identifierType === 'fingerprint') {
            primaryCondition['fingerprint'] = deviceSignature.value;
        } else if (deviceSignature.identifierType === 'userAgent') {
            primaryCondition['name'] = deviceSignature.value;
        } else {
            primaryCondition['ipAddress'] = deviceSignature.value;
        }
        conditions.push(primaryCondition);

        // Dodatkowo sprawdź po samym IP dla urządzeń Postman
        if (deviceSignature.value.includes('Postman')) {
            conditions.push({
                ...baseCondition,
                ipAddress: deviceSignature.value,
            });
        }

        for (const condition of conditions) {
            const device = await this.deviceRepository.findOneExtended({
                where: condition,
            });

            if (device) {
                return device;
            }
        }

        return null;
    }

    private async updateExistingDevice(deviceId: string, ipAddress: string): Promise<void> {
        await this.deviceRepository.update(deviceId, {
            lastLoginAt: new Date(),
            ipAddress,
        });
    }

    private async createNewDevice(
        userId: string,
        userAgent: string,
        ipAddress: string,
        fingerprint: string,
        deviceSignature: {
            identifierType: 'fingerprint' | 'userAgent' | 'ipAddress';
            value: string;
            normalizedUserAgent?: string;
        },
    ) {
        let deviceName: string;
        if (userAgent && userAgent.includes('PostmanRuntime')) {
            deviceName = 'Postman API Client';
        } else {
            deviceName = this.parseUserAgent(userAgent || 'Unknown');
        }

        const verificationToken = crypto.randomBytes(16).toString('hex');
        const fingerprintValue =
            deviceSignature.identifierType === 'fingerprint'
                ? deviceSignature.value
                : fingerprint || `generated-${crypto.randomBytes(8).toString('hex')}`;

        const existingPendingDevice = await this.deviceRepository.findOneExtended({
            where: {
                userId,
                status: DeviceStatus.PENDING,
                name: deviceName,
                ipAddress,
            },
        });

        if (existingPendingDevice) {
            return {
                deviceId: existingPendingDevice.id,
                isNewDevice: true,
                verificationToken: existingPendingDevice.verificationToken,
            };
        }

        const now = new Date();

        const newDevice = await this.deviceRepository.save({
            id: uuid(),
            userId,
            name: deviceName,
            fingerprint: fingerprintValue,
            ipAddress,
            status: DeviceStatus.PENDING,
            verificationToken,
            lastLoginAt: now,
            createdAt: now,
            updatedAt: now,
        });

        console.log(`New device detected for user ${userId}. Verification required.`);
        console.log(`Using ${deviceSignature.identifierType} as device identifier: ${deviceSignature.value}`);

        return {
            deviceId: newDevice.id,
            isNewDevice: true,
            verificationToken,
        };
    }

    private normalizeUserAgent(userAgent: string): string {
        if (!userAgent || userAgent === 'Unknown') {
            return 'Unknown';
        }

        if (userAgent.includes('PostmanRuntime')) {
            return 'Postman API Client';
        }

        return userAgent;
    }

    private parseUserAgent(userAgent: string): string {
        if (!userAgent || userAgent === 'Unknown') {
            return 'Unknown Device';
        }

        if (userAgent.includes('PostmanRuntime')) {
            return 'Postman API Client';
        }

        try {
            const parser = new UAParser(userAgent);
            const result = parser.getResult();

            const browser = result.browser.name || 'Unknown Browser';
            const os = result.os.name || 'Unknown OS';
            const osVersion = result.os.version ? ` ${result.os.version}` : '';
            const deviceType = result.device.type
                ? ` (${result.device.type.charAt(0).toUpperCase() + result.device.type.slice(1)})`
                : '';
            const deviceModel = result.device.model ? ` ${result.device.model}` : '';

            return `${browser} on ${os}${osVersion}${deviceType}${deviceModel}`;
        } catch (error) {
            console.error('Error parsing user agent:', error);
            return `${userAgent.substring(0, 30)}${userAgent.length > 30 ? '...' : ''}`;
        }
    }
}

import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HelpersService, JWTService } from '@qc/modules/common';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { Request } from 'express';
import { UAParser } from 'ua-parser-js';
import { v4 as uuid } from 'uuid';
import { DeviceStatus } from '../enums';
import {
    AuthChallengeTokenPayload,
    ChallengeOutput,
    DeviceDetectionResult,
    DeviceSignature,
    DeviceVerifyPayload,
} from '../interfaces';
import { DeviceRepository } from '../repositories/device.repository';

@Injectable()
export class DeviceService {
    constructor(
        private readonly deviceRepository: DeviceRepository,
        private readonly configService: ConfigService,
        private readonly helpersService: HelpersService,
        private readonly jwtService: JWTService,
    ) {}

    /**
     * Creates a device signature based on provided device information
     */
    createDeviceSignature(req: Request): DeviceSignature {
        const userAgent = req.headers['user-agent'] || 'Unknown';
        const ipAddress = req.ip || '0.0.0.0';
        const fingerprint = (req.headers['x-device-fingerprint'] as string) || 'unknown';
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

    /**
     * Finds an existing trusted device by user ID and signature
     */
    async findExistingDevice(userId: string, deviceSignature: DeviceSignature, deviceStatus?: DeviceStatus) {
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
            name?: string;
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

        if (deviceSignature.normalizedUserAgent?.includes('Postman')) {
            conditions.push({
                ...baseCondition,
                ipAddress: deviceSignature.value,
            });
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
     * Updates an existing device with new IP and login time
     */
    async updateDevice(deviceId: string, ipAddress: string): Promise<void> {
        await this.deviceRepository.update(deviceId, {
            lastLoginAt: new Date(),
            ipAddress,
        });
    }

    /**
     * Creates a new device in pending status
     */
    async createDevice(
        userId: string,
        userAgent: string,
        ipAddress: string,
        fingerprint: string,
        deviceSignature: DeviceSignature,
    ) {
        let deviceName: string;
        if (userAgent && userAgent.includes('PostmanRuntime')) {
            deviceName = 'Postman API Client';
        } else {
            deviceName = this.parseUserAgent(userAgent || 'Unknown');
        }

        const verificationCode = this.helpersService.generateNumericOtp(8);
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
            name: deviceName,
            fingerprint: fingerprintValue,
            ipAddress,
            status: DeviceStatus.PENDING,
            verificationCode: await bcrypt.hash(verificationCode, 10),
            lastLoginAt: now,
            createdAt: now,
            updatedAt: now,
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
     * Verifies a device using verification token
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

        const device = await this.findExistingDevice(userId, this.createDeviceSignature(req), DeviceStatus.PENDING);

        if (!device || !device.verificationCode || !(await bcrypt.compare(code, device.verificationCode))) {
            throw new BadRequestException('Invalid or expired verification token');
        }

        await this.deviceRepository.update(device.id, {
            status: DeviceStatus.TRUSTED,
            verificationCode: null,
        });

        delete incomingPayload.exp;
        delete incomingPayload.iat;
        const deviceChallengePayload: AuthChallengeTokenPayload = {
            ...incomingPayload,
            deviceVerified: true,
        };

        const authChallengeToken = await this.jwtService.signAsync(
            deviceChallengePayload,
            this.configService.get<string>('AUTH_SESSION_TOKEN_EXPIRATION') || '10m',
        );

        return {
            authChallengeToken,
        };
    }

    /**
     * Gets a list of user devices with pagination
     */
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

    public async handleDeviceVerification(userId: string, req: Request): Promise<DeviceDetectionResult | null> {
        if (!req) {
            return null;
        }

        const userAgent = req.headers['user-agent'] || 'Unknown';
        const ipAddress = req.ip || '0.0.0.0';
        const fingerprint = (req.headers['x-device-fingerprint'] as string) || 'unknown';
        const deviceSignature = this.createDeviceSignature(req);
        const existingDevice = await this.findExistingDevice(userId, deviceSignature);

        if (existingDevice) {
            await this.updateDevice(existingDevice.id, ipAddress);
            return {
                deviceId: existingDevice.id,
                isNewDevice: false,
                verificationCode: null,
            };
        }

        const newDevice = await this.createDevice(userId, userAgent, ipAddress, fingerprint, deviceSignature);

        return {
            deviceId: newDevice.deviceId,
            isNewDevice: true,
            verificationCode: newDevice.verificationCode,
        };
    }
}

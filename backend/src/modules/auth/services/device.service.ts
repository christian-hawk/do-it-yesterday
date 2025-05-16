import {
    BadRequestException,
    forwardRef,
    Inject,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeviceEntity, UserAgentEntity } from '@qc/modules/auth/entities';
import { ChallengeService } from '@qc/modules/auth/services/challenge.service';
import { HelpersService, JWTService, PaginatedResult } from '@qc/modules/common';
import { DeviceStatus } from '@qc/shared/enums';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { Request } from 'express';
import { ConfigKey } from 'src/core/enums';
import { UAParser } from 'ua-parser-js';
import { v4 as uuid } from 'uuid';
import {
    AuthChallengeTokenPayload,
    ChallengeOutput,
    DeviceCreateOutput,
    DeviceCreatePayload,
    DeviceDetectionResult,
    DeviceFindExistingPayload,
    DeviceSignature,
    DeviceVerifyPayload,
} from '../interfaces';
import { DeviceRepository } from '../repositories/device.repository';
import { UserAgentRepository } from '../repositories/user-agent.repository';

@Injectable()
export class DeviceService {
    constructor(
        private readonly deviceRepository: DeviceRepository,
        private readonly userAgentRepository: UserAgentRepository,
        private readonly configService: ConfigService,
        private readonly helpersService: HelpersService,
        private readonly jwtService: JWTService,
        @Inject(forwardRef(() => ChallengeService))
        private readonly challengeService: ChallengeService,
    ) {}

    /**
     * Creates a device signature based on provided device information
     */
    createDeviceSignature(req: Request): DeviceSignature {
        const userAgent = req.headers['user-agent'] || 'Unknown';
        const ipAddress = req.ip || '0.0.0.0';
        const fingerprint = (req.headers['x-device-fingerprint'] as string) || 'unknown';
        const parsedUserAgent = this.parseUserAgent(userAgent);

        if (fingerprint && fingerprint !== 'unknown') {
            return {
                identifierType: 'fingerprint',
                value: fingerprint,
                parsedUserAgent,
                fullUserAgent: userAgent,
            };
        }

        if (userAgent && userAgent !== 'Unknown') {
            return {
                identifierType: 'userAgent',
                value: parsedUserAgent,
                parsedUserAgent,
                fullUserAgent: userAgent,
            };
        }

        return {
            identifierType: 'ipAddress',
            value: ipAddress,
            parsedUserAgent,
            fullUserAgent: userAgent,
        };
    }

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
            // We'll find devices by fingerprint or IP, and then filter by userAgent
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
                const userAgent = await this.userAgentRepository.findOneExtended({
                    where: { fullUserAgent: deviceSignature.fullUserAgent },
                });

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
     * Finds or creates UserAgentEntity
     */
    private async findOrCreateUserAgent(userAgent: string): Promise<UserAgentEntity> {
        if (!userAgent || userAgent === 'Unknown') {
            userAgent = 'Unknown';
        }

        const existingUserAgent = await this.userAgentRepository.findOneExtended({
            where: { fullUserAgent: userAgent },
        });

        if (existingUserAgent) {
            return existingUserAgent;
        }

        const parsedUserAgent = this.parseUserAgent(userAgent);

        try {
            const parser = new UAParser(userAgent);
            const result = parser.getResult();

            const now = new Date();
            return await this.userAgentRepository.save({
                id: uuid(),
                fullUserAgent: userAgent,
                parsedUserAgent,
                browser: result.browser.name || 'Unknown Browser',
                os: result.os.name || 'Unknown OS',
                deviceType: result.device.type || undefined,
                createdAt: now,
                updatedAt: now,
            });
        } catch (error) {
            console.error('Error parsing user agent:', error);
            const now = new Date();
            return await this.userAgentRepository.save({
                id: uuid(),
                fullUserAgent: userAgent,
                parsedUserAgent,
                browser: 'Unknown',
                os: 'Unknown',
                deviceType: undefined,
                createdAt: now,
                updatedAt: now,
            });
        }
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

        const userAgentEntity = await this.findOrCreateUserAgent(userAgent);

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

        const device = await this.findExistingDevice({
            userId,
            deviceSignature: this.createDeviceSignature(req),
            deviceStatus: DeviceStatus.PENDING,
        });

        if (!device || !device.verificationCode || !(await bcrypt.compare(code, device.verificationCode))) {
            throw new BadRequestException('Invalid or expired verification token');
        }

        await this.deviceRepository.update(device.id, {
            status: DeviceStatus.TRUSTED,
            verificationCode: null,
        });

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

        return this.challengeService.processNextChallenge(userId, intermediateToken, req);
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

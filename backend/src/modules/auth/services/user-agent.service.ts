import { Injectable } from '@nestjs/common';
import { v4 as uuid } from 'uuid';
import { UAParser } from 'ua-parser-js';
import { UserAgentEntity } from '../entities';
import { UserAgentRepository } from '../repositories/user-agent.repository';
import { Request } from 'express';
import { DeviceSignature } from '../interfaces';

@Injectable()
export class UserAgentService {
    constructor(
        private readonly userAgentRepository: UserAgentRepository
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
     * Parses user agent string into a readable format
     */
    parseUserAgent(userAgent: string): string {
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

    /**
     * Finds or creates UserAgentEntity
     */
    async findOrCreateUserAgent(userAgent: string): Promise<UserAgentEntity> {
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
} 
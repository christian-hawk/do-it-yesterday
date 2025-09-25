import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { ConfigKey } from '@qc/core/enums';

@Injectable()
export class PasswordHashingService {
    constructor(private readonly configService: ConfigService) {}

    /**
     * Hashes a password using Argon2id with configured parameters.
     *
     * @param password - The plain text password to hash
     * @returns Promise containing the hashed password
     */
    async hashPassword(password: string): Promise<string> {
        const memoryCost = this.configService.get<number>(ConfigKey.ARGON2_MEMORY_COST) || 65536; // 64 MB
        const timeCost = this.configService.get<number>(ConfigKey.ARGON2_TIME_COST) || 3; // 3 iterations
        const parallelism = this.configService.get<number>(ConfigKey.ARGON2_PARALLELISM) || 1; // 1 thread

        return argon2.hash(password, {
            type: argon2.argon2id,
            memoryCost,
            timeCost,
            parallelism,
            hashLength: 32, // 32 bytes output
        });
    }

    /**
     * Verifies a password against its hash using Argon2id.
     *
     * @param hash - The hashed password
     * @param password - The plain text password to verify
     * @returns Promise containing true if password matches, false otherwise
     */
    async verifyPassword(hash: string, password: string): Promise<boolean> {
        try {
            return await argon2.verify(hash, password);
        } catch (error) {
            console.error('Password verification failed:', error);
            return false;
        }
    }
}

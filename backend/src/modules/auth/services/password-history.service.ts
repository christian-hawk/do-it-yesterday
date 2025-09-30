import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { ConfigKey } from 'src/core/enums';
import { PasswordHistoryRepository } from '../repositories';
import { addDays, differenceInDays, isAfter } from 'date-fns';
import { EntityManager } from 'typeorm';

@Injectable()
export class PasswordHistoryService {
    private readonly passwordHistoryLimit: number;
    private readonly passwordExpirationDays: number;

    constructor(
        private readonly passwordHistoryRepository: PasswordHistoryRepository,
        private readonly configService: ConfigService,
    ) {
        this.passwordHistoryLimit = this.configService.get<number>(ConfigKey.PASSWORD_HISTORY_LIMIT)!;
        this.passwordExpirationDays = this.configService.get<number>(ConfigKey.PASSWORD_EXPIRATION_DAYS)!;
    }

    /**
     * Adds a password to the user's password history.
     * Maintains the configured history limit by removing oldest entries.
     *
     * @param userId - The user's unique identifier
     * @param hashedPassword - The hashed password to store
     * @param entityManager - Optional entity manager for transaction support
     * @returns Promise that resolves when the operation is complete
     */
    async addToPasswordHistory(userId: string, hashedPassword: string, entityManager?: EntityManager): Promise<void> {
        const repository = entityManager
            ? entityManager.getRepository(this.passwordHistoryRepository.target)
            : this.passwordHistoryRepository;

        await repository.save({
            userId,
            hashedPassword,
            createdAt: new Date(),
        });

        const allHistory = await repository.find({
            where: { userId },
            order: { createdAt: 'DESC' },
        });

        if (allHistory.length > this.passwordHistoryLimit) {
            const entriesToDelete = allHistory.slice(this.passwordHistoryLimit);
            for (const entry of entriesToDelete) {
                if (repository instanceof PasswordHistoryRepository) {
                    await repository.hardDelete(entry.id);
                } else {
                    await repository.delete(entry.id);
                }
            }
        }
    }

    /**
     * Checks if a password has been used before.
     * Validates against the configured number of recent passwords.
     *
     * @param userId - The user's unique identifier
     * @param newPassword - The new password to check against history
     * @returns Promise that resolves to true if password is valid
     * @throws {BadRequestException} When password has been used recently
     */
    async checkPasswordHistory(userId: string, newPassword: string): Promise<boolean> {
        const passwordHistory = await this.passwordHistoryRepository.find({
            where: { userId },
            order: { createdAt: 'DESC' },
            take: this.passwordHistoryLimit,
        });

        for (const historyEntry of passwordHistory) {
            try {
                let passwordMatches = false;
                
                // Check if it's an Argon2id hash
                if (historyEntry.hashedPassword.startsWith('$argon2id$')) {
                    passwordMatches = await argon2.verify(historyEntry.hashedPassword, newPassword);
                }
                // Check if it's a bcrypt hash (backward compatibility)
                else if (historyEntry.hashedPassword.startsWith('$2a$') || 
                         historyEntry.hashedPassword.startsWith('$2b$') || 
                         historyEntry.hashedPassword.startsWith('$2y$')) {
                    const bcrypt = require('bcrypt');
                    passwordMatches = await bcrypt.compare(newPassword, historyEntry.hashedPassword);
                }
                
                if (passwordMatches) {
                    throw new BadRequestException(
                        `This password has been used recently. You must use a password that hasn't been used in the last ${this.passwordHistoryLimit} changes.`,
                    );
                }
            } catch (error) {
                console.error('Password verification failed:', error);
                // If verification fails, continue checking other entries
                continue;
            }
        }

        return true;
    }

    /**
     * Evaluates if a password has expired based on the creation date.
     * Considers grace period for warnings before enforcing expiration.
     *
     * @param passwordCreatedAt - Date when the password was created
     * @returns Object containing expiration status and remaining days information
     */
    checkPasswordExpiration(passwordCreatedAt: Date): {
        needsChange: boolean;
        daysRemaining?: number;
        inGracePeriod?: boolean;
    } {
        const now = new Date();
        const expirationDate = addDays(passwordCreatedAt, this.passwordExpirationDays);
        const daysUntilExpiration = differenceInDays(expirationDate, now);

        if (isAfter(now, expirationDate)) {
            return { needsChange: true, daysRemaining: 0 };
        }

        const gracePeriodDays = 7;
        const inGracePeriod = daysUntilExpiration <= gracePeriodDays;

        return {
            needsChange: false,
            daysRemaining: daysUntilExpiration,
            inGracePeriod,
        };
    }

    /**
     * Checks password expiration status for a specific user.
     * Retrieves the latest password entry and evaluates its expiration status.
     *
     * @param userId - The user's unique identifier
     * @returns Promise containing expiration status, days remaining, and grace period info
     */
    async checkPasswordExpirationForUser(userId: string): Promise<{
        needsChange: boolean;
        daysRemaining?: number;
        inGracePeriod?: boolean;
    }> {
        const latestPasswordEntry = await this.passwordHistoryRepository.findOne({
            where: { userId },
            order: { createdAt: 'DESC' },
        });
        if (!latestPasswordEntry) {
            return { needsChange: false };
        }
        return this.checkPasswordExpiration(latestPasswordEntry.createdAt);
    }
}

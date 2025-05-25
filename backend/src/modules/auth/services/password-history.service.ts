import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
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
            const passwordMatches = await bcrypt.compare(newPassword, historyEntry.hashedPassword);
            if (passwordMatches) {
                throw new BadRequestException(
                    `This password has been used recently. You must use a password that hasn't been used in the last ${this.passwordHistoryLimit} changes.`,
                );
            }
        }

        return true;
    }

    /**
     * Checks if a password needs to be changed based on age.
     * Calculates expiration status including grace period handling.
     * 
     * @param passwordUpdatedAt - The date when the password was last updated
     * @returns Object containing expiration status and remaining days
     */
    private checkPasswordExpiration(passwordUpdatedAt: Date): {
        needsChange: boolean;
        daysRemaining?: number;
        inGracePeriod?: boolean;
    } {
        const expirationDate = addDays(new Date(passwordUpdatedAt), this.passwordExpirationDays);
        const now = new Date();
        if (isAfter(now, expirationDate)) {
            const gracePeriodEnd = addDays(expirationDate, 3);
            if (isAfter(now, gracePeriodEnd)) {
                return {
                    needsChange: true,
                    inGracePeriod: false,
                };
            } else {
                const graceDaysRemaining = differenceInDays(gracePeriodEnd, now);
                return {
                    needsChange: true,
                    inGracePeriod: true,
                    daysRemaining: graceDaysRemaining,
                };
            }
        } else {
            const daysRemaining = differenceInDays(expirationDate, now);
            return {
                needsChange: false,
                daysRemaining,
            };
        }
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

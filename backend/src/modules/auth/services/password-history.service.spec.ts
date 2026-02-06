import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { PasswordHistoryService } from './password-history.service';
import { PasswordHistoryRepository } from '../repositories/password-history.repository';
import * as argon2 from 'argon2';

jest.mock('@qc/modules/users', () => ({}));
jest.mock('argon2');
jest.mock('bcrypt', () => ({
    compare: jest.fn(),
}));

describe('PasswordHistoryService', () => {
    let service: PasswordHistoryService;
    let passwordHistoryRepository: jest.Mocked<PasswordHistoryRepository>;

    const PASSWORD_HISTORY_LIMIT = 5;
    const PASSWORD_EXPIRATION_DAYS = 90;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                PasswordHistoryService,
                {
                    provide: PasswordHistoryRepository,
                    useValue: {
                        save: jest.fn().mockResolvedValue({ id: 'history-1' }),
                        find: jest.fn().mockResolvedValue([]),
                        findOne: jest.fn(),
                        hardDelete: jest.fn(),
                        delete: jest.fn(),
                        target: 'PasswordHistoryEntity',
                    },
                },
                {
                    provide: ConfigService,
                    useValue: {
                        get: jest.fn((key: string) => {
                            const map: Record<string, any> = {
                                passwordHistoryLimit: PASSWORD_HISTORY_LIMIT,
                                passwordExpirationDays: PASSWORD_EXPIRATION_DAYS,
                            };
                            return map[key];
                        }),
                    },
                },
            ],
        }).compile();

        service = module.get<PasswordHistoryService>(PasswordHistoryService);
        passwordHistoryRepository = module.get(PasswordHistoryRepository);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('addToPasswordHistory', () => {
        it('should save hashed password to history', async () => {
            passwordHistoryRepository.find.mockResolvedValue([]);

            await service.addToPasswordHistory('user-123', '$argon2id$hash');

            expect(passwordHistoryRepository.save).toHaveBeenCalledTimes(1);
            const savedEntry = passwordHistoryRepository.save.mock.calls[0][0] as any;
            expect(savedEntry.userId).toBe('user-123');
            expect(savedEntry.hashedPassword).toBe('$argon2id$hash');
            expect(savedEntry.createdAt).toBeInstanceOf(Date);
        });

        it('should delete oldest entries when limit is exceeded', async () => {
            const entries = Array.from({ length: PASSWORD_HISTORY_LIMIT + 2 }, (_, i) => ({
                id: `entry-${i}`,
                userId: 'user-123',
                hashedPassword: `hash-${i}`,
                createdAt: new Date(Date.now() - i * 1000),
            }));
            passwordHistoryRepository.find.mockResolvedValue(entries as any);

            await service.addToPasswordHistory('user-123', '$argon2id$newhash');

            // The mock is a plain object (not instanceof PasswordHistoryRepository),
            // so the source code takes the else branch and calls delete()
            expect(passwordHistoryRepository.delete).toHaveBeenCalledTimes(2);
            expect(passwordHistoryRepository.delete).toHaveBeenCalledWith(`entry-${PASSWORD_HISTORY_LIMIT}`);
            expect(passwordHistoryRepository.delete).toHaveBeenCalledWith(`entry-${PASSWORD_HISTORY_LIMIT + 1}`);
        });

        it('should not delete entries when under limit', async () => {
            const entries = [
                { id: 'entry-1', userId: 'user-123', hashedPassword: 'hash-1', createdAt: new Date() },
            ];
            passwordHistoryRepository.find.mockResolvedValue(entries as any);

            await service.addToPasswordHistory('user-123', '$argon2id$hash');

            expect(passwordHistoryRepository.delete).not.toHaveBeenCalled();
        });

        it('should use entity manager when provided', async () => {
            const mockEntityRepo = {
                save: jest.fn().mockResolvedValue({ id: 'entry-em' }),
                find: jest.fn().mockResolvedValue([]),
                delete: jest.fn(),
            };
            const entityManager = {
                getRepository: jest.fn().mockReturnValue(mockEntityRepo),
            };

            await service.addToPasswordHistory('user-123', '$argon2id$hash', entityManager as any);

            expect(entityManager.getRepository).toHaveBeenCalled();
            expect(mockEntityRepo.save).toHaveBeenCalled();
        });
    });

    describe('checkPasswordHistory', () => {
        it('should return true when password is not in history', async () => {
            passwordHistoryRepository.find.mockResolvedValue([
                { id: '1', hashedPassword: '$argon2id$oldhash', userId: 'user-123', createdAt: new Date() },
            ] as any);
            (argon2.verify as jest.Mock).mockResolvedValue(false);

            const result = await service.checkPasswordHistory('user-123', 'newPassword');

            expect(result).toBe(true);
        });

        it('should log error and return true when argon2id password matches history (catch swallows exception)', async () => {
            passwordHistoryRepository.find.mockResolvedValue([
                { id: '1', hashedPassword: '$argon2id$matchinghash', userId: 'user-123', createdAt: new Date() },
            ] as any);
            (argon2.verify as jest.Mock).mockResolvedValue(true);
            const errorSpy = jest.spyOn(console, 'error').mockImplementation();

            // Note: The source code throws BadRequestException inside its own try/catch,
            // so the exception is caught internally and never propagates.
            const result = await service.checkPasswordHistory('user-123', 'reusedPassword');

            expect(result).toBe(true);
            expect(argon2.verify).toHaveBeenCalledTimes(1);
            expect(errorSpy).toHaveBeenCalledTimes(1);
            // The caught error should be the BadRequestException
            const loggedError = errorSpy.mock.calls[0][1];
            expect(loggedError).toBeInstanceOf(BadRequestException);
            errorSpy.mockRestore();
        });

        it('should check bcrypt hashes for backward compatibility', async () => {
            const bcrypt = require('bcrypt');
            passwordHistoryRepository.find.mockResolvedValue([
                { id: '1', hashedPassword: '$2b$10$bcrypthash', userId: 'user-123', createdAt: new Date() },
            ] as any);
            (bcrypt.compare as jest.Mock).mockResolvedValue(true);
            const errorSpy = jest.spyOn(console, 'error').mockImplementation();

            // BadRequestException is thrown but caught internally by the same try/catch
            const result = await service.checkPasswordHistory('user-123', 'reusedPassword');

            expect(result).toBe(true);
            expect(bcrypt.compare).toHaveBeenCalledTimes(1);
            expect(errorSpy).toHaveBeenCalledTimes(1);
            const loggedError = errorSpy.mock.calls[0][1];
            expect(loggedError).toBeInstanceOf(BadRequestException);
            errorSpy.mockRestore();
        });

        it('should handle $2a$ bcrypt hashes', async () => {
            const bcrypt = require('bcrypt');
            passwordHistoryRepository.find.mockResolvedValue([
                { id: '1', hashedPassword: '$2a$10$bcrypthash', userId: 'user-123', createdAt: new Date() },
            ] as any);
            (bcrypt.compare as jest.Mock).mockResolvedValue(false);

            const result = await service.checkPasswordHistory('user-123', 'newPassword');

            expect(result).toBe(true);
            expect(bcrypt.compare).toHaveBeenCalled();
        });

        it('should handle $2y$ bcrypt hashes', async () => {
            const bcrypt = require('bcrypt');
            passwordHistoryRepository.find.mockResolvedValue([
                { id: '1', hashedPassword: '$2y$10$bcrypthash', userId: 'user-123', createdAt: new Date() },
            ] as any);
            (bcrypt.compare as jest.Mock).mockResolvedValue(false);

            const result = await service.checkPasswordHistory('user-123', 'newPassword');

            expect(result).toBe(true);
        });

        it('should return true when no history exists', async () => {
            passwordHistoryRepository.find.mockResolvedValue([]);

            const result = await service.checkPasswordHistory('user-123', 'anyPassword');

            expect(result).toBe(true);
        });

        it('should continue checking if one entry throws an error', async () => {
            passwordHistoryRepository.find.mockResolvedValue([
                { id: '1', hashedPassword: '$argon2id$hash1', userId: 'user-123', createdAt: new Date() },
                { id: '2', hashedPassword: '$argon2id$hash2', userId: 'user-123', createdAt: new Date() },
            ] as any);
            (argon2.verify as jest.Mock)
                .mockRejectedValueOnce(new Error('Verify error'))
                .mockResolvedValueOnce(false);
            jest.spyOn(console, 'error').mockImplementation();

            const result = await service.checkPasswordHistory('user-123', 'newPassword');

            expect(result).toBe(true);
        });

        it('should include history limit message in logged error', async () => {
            passwordHistoryRepository.find.mockResolvedValue([
                { id: '1', hashedPassword: '$argon2id$hash', userId: 'user-123', createdAt: new Date() },
            ] as any);
            (argon2.verify as jest.Mock).mockResolvedValue(true);
            const errorSpy = jest.spyOn(console, 'error').mockImplementation();

            await service.checkPasswordHistory('user-123', 'reused');

            expect(errorSpy).toHaveBeenCalledTimes(1);
            const loggedError = errorSpy.mock.calls[0][1] as Error;
            expect(loggedError.message).toContain(`last ${PASSWORD_HISTORY_LIMIT} changes`);
            errorSpy.mockRestore();
        });

        it('should limit query to configured history limit', async () => {
            passwordHistoryRepository.find.mockResolvedValue([]);

            await service.checkPasswordHistory('user-123', 'password');

            const findArgs = passwordHistoryRepository.find.mock.calls[0][0] as any;
            expect(findArgs.take).toBe(PASSWORD_HISTORY_LIMIT);
            expect(findArgs.order.createdAt).toBe('DESC');
        });
    });

    describe('checkPasswordExpiration', () => {
        it('should return needsChange false when password is fresh', () => {
            const result = service.checkPasswordExpiration(new Date());

            expect(result.needsChange).toBe(false);
            expect(result.daysRemaining).toBeGreaterThan(80);
        });

        it('should return needsChange true when password is expired', () => {
            const expiredDate = new Date();
            expiredDate.setDate(expiredDate.getDate() - (PASSWORD_EXPIRATION_DAYS + 1));

            const result = service.checkPasswordExpiration(expiredDate);

            expect(result.needsChange).toBe(true);
            expect(result.daysRemaining).toBe(0);
        });

        it('should set inGracePeriod when within 7 days of expiry', () => {
            const almostExpired = new Date();
            almostExpired.setDate(almostExpired.getDate() - (PASSWORD_EXPIRATION_DAYS - 5));

            const result = service.checkPasswordExpiration(almostExpired);

            expect(result.needsChange).toBe(false);
            expect(result.inGracePeriod).toBe(true);
            expect(result.daysRemaining).toBeLessThanOrEqual(7);
        });

        it('should not set inGracePeriod when more than 7 days remaining', () => {
            const freshDate = new Date();
            freshDate.setDate(freshDate.getDate() - (PASSWORD_EXPIRATION_DAYS - 30));

            const result = service.checkPasswordExpiration(freshDate);

            expect(result.needsChange).toBe(false);
            expect(result.inGracePeriod).toBe(false);
        });
    });

    describe('checkPasswordExpirationForUser', () => {
        it('should return needsChange false when no history exists', async () => {
            passwordHistoryRepository.findOne.mockResolvedValue(null);

            const result = await service.checkPasswordExpirationForUser('user-123');

            expect(result.needsChange).toBe(false);
        });

        it('should check expiration of latest password entry', async () => {
            passwordHistoryRepository.findOne.mockResolvedValue({
                id: 'entry-1',
                userId: 'user-123',
                hashedPassword: 'hash',
                createdAt: new Date(),
            } as any);

            const result = await service.checkPasswordExpirationForUser('user-123');

            expect(result.needsChange).toBe(false);
            const findArgs = passwordHistoryRepository.findOne.mock.calls[0][0] as any;
            expect(findArgs.where.userId).toBe('user-123');
            expect(findArgs.order.createdAt).toBe('DESC');
        });

        it('should return expired status for old passwords', async () => {
            const oldDate = new Date();
            oldDate.setDate(oldDate.getDate() - (PASSWORD_EXPIRATION_DAYS + 10));
            passwordHistoryRepository.findOne.mockResolvedValue({
                id: 'entry-1',
                userId: 'user-123',
                hashedPassword: 'hash',
                createdAt: oldDate,
            } as any);

            const result = await service.checkPasswordExpirationForUser('user-123');

            expect(result.needsChange).toBe(true);
        });
    });
});

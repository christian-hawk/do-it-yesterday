import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PasswordHashingService } from './password-hashing.service';
import * as argon2 from 'argon2';

jest.mock('argon2');

describe('PasswordHashingService', () => {
    let service: PasswordHashingService;
    let configService: jest.Mocked<ConfigService>;

    const mockConfig = {
        argon2MemoryCost: 65536,
        argon2TimeCost: 3,
        argon2Parallelism: 4,
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                PasswordHashingService,
                {
                    provide: ConfigService,
                    useValue: {
                        get: jest.fn((key: string) => {
                            const map: Record<string, any> = {
                                argon2MemoryCost: mockConfig.argon2MemoryCost,
                                argon2TimeCost: mockConfig.argon2TimeCost,
                                argon2Parallelism: mockConfig.argon2Parallelism,
                            };
                            return map[key];
                        }),
                    },
                },
            ],
        }).compile();

        service = module.get<PasswordHashingService>(PasswordHashingService);
        configService = module.get(ConfigService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('hashPassword', () => {
        it('should hash a password using argon2id', async () => {
            const password = 'StrongPass123!';
            const hashedPassword = '$argon2id$v=19$m=65536,t=3,p=4$hash';
            (argon2.hash as jest.Mock).mockResolvedValue(hashedPassword);

            const result = await service.hashPassword(password);

            expect(result).toBe(hashedPassword);
            expect(argon2.hash).toHaveBeenCalledWith(password, {
                type: argon2.argon2id,
                memoryCost: mockConfig.argon2MemoryCost,
                timeCost: mockConfig.argon2TimeCost,
                parallelism: mockConfig.argon2Parallelism,
                hashLength: 32,
            });
        });

        it('should use config values for hash parameters', async () => {
            (argon2.hash as jest.Mock).mockResolvedValue('hashed');

            await service.hashPassword('password');

            expect(configService.get).toHaveBeenCalledTimes(3);
        });

        it('should return different hashes for different passwords', async () => {
            (argon2.hash as jest.Mock)
                .mockResolvedValueOnce('hash1')
                .mockResolvedValueOnce('hash2');

            const hash1 = await service.hashPassword('password1');
            const hash2 = await service.hashPassword('password2');

            expect(hash1).not.toBe(hash2);
        });

        it('should propagate argon2 errors', async () => {
            (argon2.hash as jest.Mock).mockRejectedValue(new Error('Hashing failed'));

            try {
                await service.hashPassword('password');
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toBe('Hashing failed');
            }
        });
    });

    describe('verifyPassword', () => {
        it('should return true for matching password', async () => {
            (argon2.verify as jest.Mock).mockResolvedValue(true);

            const result = await service.verifyPassword('$argon2id$hash', 'correct-password');

            expect(result).toBe(true);
            expect(argon2.verify).toHaveBeenCalledWith('$argon2id$hash', 'correct-password');
        });

        it('should return false for non-matching password', async () => {
            (argon2.verify as jest.Mock).mockResolvedValue(false);

            const result = await service.verifyPassword('$argon2id$hash', 'wrong-password');

            expect(result).toBe(false);
        });

        it('should return false when argon2 throws an error', async () => {
            (argon2.verify as jest.Mock).mockRejectedValue(new Error('Verification error'));
            const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

            const result = await service.verifyPassword('invalid-hash', 'password');

            expect(result).toBe(false);
            expect(consoleSpy).toHaveBeenCalled();
            consoleSpy.mockRestore();
        });

        it('should handle empty hash gracefully', async () => {
            (argon2.verify as jest.Mock).mockRejectedValue(new Error('Invalid hash'));
            jest.spyOn(console, 'error').mockImplementation();

            const result = await service.verifyPassword('', 'password');

            expect(result).toBe(false);
        });

        it('should handle empty password gracefully', async () => {
            (argon2.verify as jest.Mock).mockResolvedValue(false);

            const result = await service.verifyPassword('$argon2id$hash', '');

            expect(result).toBe(false);
        });
    });
});

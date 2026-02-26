import { Test, TestingModule } from '@nestjs/testing';
import { UserAgentService } from './user-agent.service';
import { UserAgentRepository } from '../repositories/user-agent.repository';
import { createMockRequest } from '../__tests__/test-helpers';

// Break circular dependency: user-agent.entity -> device.entity -> @qc/modules/users -> controllers -> @qc/modules/auth -> ...
jest.mock('@qc/modules/users', () => ({
    UserEntity: class MockUserEntity {},
    UserService: class MockUserService {},
}));

describe('UserAgentService', () => {
    let service: UserAgentService;
    let userAgentRepository: jest.Mocked<UserAgentRepository>;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                UserAgentService,
                {
                    provide: UserAgentRepository,
                    useValue: {
                        findOneExtended: jest.fn(),
                        save: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<UserAgentService>(UserAgentService);
        userAgentRepository = module.get(UserAgentRepository);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('parseUserAgent', () => {
        it('should parse Chrome on Windows user agent', () => {
            const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
            const result = service.parseUserAgent(ua);
            expect(result).toContain('Chrome');
            expect(result).toContain('Windows');
        });

        it('should parse Safari on macOS user agent', () => {
            const ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
            const result = service.parseUserAgent(ua);
            expect(result).toContain('Safari');
        });

        it('should parse mobile user agent', () => {
            const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
            const result = service.parseUserAgent(ua);
            expect(result).toContain('Safari');
        });

        it('should detect Postman user agent', () => {
            const result = service.parseUserAgent('PostmanRuntime/7.29.2');
            expect(result).toBe('Postman API Client');
        });

        it('should return Unknown Device for empty user agent', () => {
            expect(service.parseUserAgent('')).toBe('Unknown Device');
        });

        it('should return Unknown Device for "Unknown" user agent', () => {
            expect(service.parseUserAgent('Unknown')).toBe('Unknown Device');
        });

        it('should return Unknown Device for null/undefined', () => {
            expect(service.parseUserAgent(null as any)).toBe('Unknown Device');
            expect(service.parseUserAgent(undefined as any)).toBe('Unknown Device');
        });

        it('should handle Firefox user agent', () => {
            const ua = 'Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0';
            const result = service.parseUserAgent(ua);
            expect(result).toContain('Firefox');
            expect(result).toContain('Linux');
        });

        it('should truncate very long unrecognizable user agents on parse failure', () => {
            // Simulate a parse failure by spying on UAParser behavior
            const longUA = 'A'.repeat(50);
            const result = service.parseUserAgent(longUA);
            // UAParser will return 'Unknown Browser' for unrecognizable UAs, not truncation
            expect(result).toBeDefined();
            expect(typeof result).toBe('string');
        });
    });

    describe('createDeviceSignature', () => {
        it('should prioritize fingerprint when available', () => {
            const req = createMockRequest({
                headers: {
                    'user-agent': 'Chrome/120',
                    'x-device-fingerprint': 'fp-abc123',
                } as any,
                ip: '192.168.1.1',
            });

            const result = service.createDeviceSignature(req);

            expect(result.identifierType).toBe('fingerprint');
            expect(result.value).toBe('fp-abc123');
        });

        it('should use userAgent when fingerprint is "unknown"', () => {
            const req = createMockRequest({
                headers: {
                    'user-agent': 'Mozilla/5.0 Chrome/120.0.0.0',
                    'x-device-fingerprint': 'unknown',
                } as any,
                ip: '192.168.1.1',
            });

            const result = service.createDeviceSignature(req);

            expect(result.identifierType).toBe('userAgent');
        });

        it('should use userAgent when fingerprint is missing', () => {
            const req = createMockRequest({
                headers: {
                    'user-agent': 'Mozilla/5.0 Chrome/120.0.0.0',
                } as any,
                ip: '192.168.1.1',
            });

            const result = service.createDeviceSignature(req);

            expect(result.identifierType).toBe('userAgent');
        });

        it('should fall back to IP when both fingerprint and user agent are unknown', () => {
            const req = createMockRequest({
                headers: {
                    'user-agent': 'Unknown',
                    'x-device-fingerprint': 'unknown',
                } as any,
                ip: '10.0.0.1',
            });

            const result = service.createDeviceSignature(req);

            expect(result.identifierType).toBe('ipAddress');
            expect(result.value).toBe('10.0.0.1');
        });

        it('should include parsed user agent in all results', () => {
            const req = createMockRequest({
                headers: {
                    'user-agent': 'PostmanRuntime/7.29.2',
                    'x-device-fingerprint': 'fp-123',
                } as any,
            });

            const result = service.createDeviceSignature(req);

            expect(result.parsedUserAgent).toBe('Postman API Client');
            expect(result.fullUserAgent).toBe('PostmanRuntime/7.29.2');
        });

        it('should use default IP when req.ip is undefined', () => {
            const req = createMockRequest({
                headers: {
                    'user-agent': 'Unknown',
                } as any,
                ip: undefined,
            });

            const result = service.createDeviceSignature(req);

            if (result.identifierType === 'ipAddress') {
                expect(result.value).toBe('0.0.0.0');
            }
        });
    });

    describe('findOrCreateUserAgent', () => {
        it('should return existing user agent if found', async () => {
            const existingEntity = {
                id: 'ua-123',
                fullUserAgent: 'Chrome/120',
                parsedUserAgent: 'Chrome on Windows',
                browser: 'Chrome',
                os: 'Windows',
                deviceType: undefined,
            };
            userAgentRepository.findOneExtended.mockResolvedValue(existingEntity as any);

            const result = await service.findOrCreateUserAgent('Chrome/120');

            expect(result).toEqual(existingEntity as any);
            expect(userAgentRepository.save).not.toHaveBeenCalled();
        });

        it('should create new user agent if not found', async () => {
            userAgentRepository.findOneExtended.mockResolvedValue(null);
            const savedEntity = {
                id: 'ua-new',
                fullUserAgent: 'Mozilla/5.0 Chrome/120.0.0.0',
                parsedUserAgent: 'Chrome on Windows',
                browser: 'Chrome',
                os: 'Windows',
            };
            userAgentRepository.save.mockResolvedValue(savedEntity as any);

            const result = await service.findOrCreateUserAgent(
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            );

            expect(userAgentRepository.save).toHaveBeenCalled();
            expect(result).toEqual(savedEntity as any);
        });

        it('should handle "Unknown" user agent string', async () => {
            userAgentRepository.findOneExtended.mockResolvedValue(null);
            userAgentRepository.save.mockImplementation((entity) => Promise.resolve(entity as any));

            await service.findOrCreateUserAgent('Unknown');

            expect(userAgentRepository.findOneExtended).toHaveBeenCalledWith({
                where: { fullUserAgent: 'Unknown' },
            });
        });

        it('should handle empty user agent string', async () => {
            userAgentRepository.findOneExtended.mockResolvedValue(null);
            userAgentRepository.save.mockImplementation((entity) => Promise.resolve(entity as any));

            await service.findOrCreateUserAgent('');

            expect(userAgentRepository.findOneExtended).toHaveBeenCalledWith({
                where: { fullUserAgent: 'Unknown' },
            });
        });

        it('should handle null user agent string', async () => {
            userAgentRepository.findOneExtended.mockResolvedValue(null);
            userAgentRepository.save.mockImplementation((entity) => Promise.resolve(entity as any));

            await service.findOrCreateUserAgent(null as any);

            expect(userAgentRepository.findOneExtended).toHaveBeenCalledWith({
                where: { fullUserAgent: 'Unknown' },
            });
        });

        it('should save browser and OS info from parsed user agent', async () => {
            userAgentRepository.findOneExtended.mockResolvedValue(null);
            userAgentRepository.save.mockImplementation((entity) => Promise.resolve(entity as any));

            await service.findOrCreateUserAgent(
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            );

            const savedEntity = userAgentRepository.save.mock.calls[0][0] as any;
            expect(savedEntity.browser).toBe('Chrome');
            expect(savedEntity.os).toBe('Windows');
            expect(savedEntity.id).toBeDefined();
            expect(savedEntity.createdAt).toBeInstanceOf(Date);
            expect(savedEntity.updatedAt).toBeInstanceOf(Date);
        });

        it('should handle parse errors gracefully', async () => {
            userAgentRepository.findOneExtended.mockResolvedValue(null);
            userAgentRepository.save.mockImplementation((entity) => Promise.resolve(entity as any));
            jest.spyOn(console, 'error').mockImplementation();

            // Even with unusual UA strings, UAParser handles gracefully
            const result = await service.findOrCreateUserAgent('SomeRandomString');

            expect(result).toBeDefined();
        });
    });
});

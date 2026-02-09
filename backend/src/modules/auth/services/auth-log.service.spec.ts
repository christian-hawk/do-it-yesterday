import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuthLogService } from './auth-log.service';
import { AuthLogRepository } from '../repositories/auth-log.repository';
import { UserAgentService } from './user-agent.service';
import { AuthLogType } from '../enums/auth-log-type.enum';
import { createMockRequest } from '../__tests__/test-helpers';
import { AuthFailedEvent } from '../../audit/events';
import { AuditAction } from '../../audit/enums';

jest.mock('@qc/modules/users', () => ({}));

describe('AuthLogService', () => {
    let service: AuthLogService;
    let authLogRepository: jest.Mocked<AuthLogRepository>;
    let userAgentService: jest.Mocked<UserAgentService>;
    let eventEmitter: jest.Mocked<EventEmitter2>;

    const mockUserAgentEntity = {
        id: 'ua-123',
        fullUserAgent: 'Chrome/120',
        parsedUserAgent: 'Chrome on Windows',
    };

    const mockDeviceSignature = {
        identifierType: 'fingerprint' as const,
        value: 'fp-abc123',
        parsedUserAgent: 'Chrome on Windows',
        fullUserAgent: 'Chrome/120',
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AuthLogService,
                {
                    provide: AuthLogRepository,
                    useValue: {
                        createAuthLog: jest.fn().mockResolvedValue({ id: 'log-123' }),
                    },
                },
                {
                    provide: UserAgentService,
                    useValue: {
                        createDeviceSignature: jest.fn().mockReturnValue(mockDeviceSignature),
                        findOrCreateUserAgent: jest.fn().mockResolvedValue(mockUserAgentEntity),
                    },
                },
                {
                    provide: EventEmitter2,
                    useValue: {
                        emit: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<AuthLogService>(AuthLogService);
        authLogRepository = module.get(AuthLogRepository);
        userAgentService = module.get(UserAgentService);
        eventEmitter = module.get(EventEmitter2);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('logFailedLogin', () => {
        it('should create auth log for failed login', async () => {
            const req = createMockRequest();

            await service.logFailedLogin('user-123', 'test@example.com', req);

            expect(authLogRepository.createAuthLog).toHaveBeenCalledTimes(1);
            const callArgs = authLogRepository.createAuthLog.mock.calls[0][0];
            expect(callArgs.userId).toBe('user-123');
            expect(callArgs.userAgentId).toBe('ua-123');
            expect(callArgs.type).toBe(AuthLogType.INVALID_PASSWORD);
        });

        it('should emit auth.failed event', async () => {
            const req = createMockRequest();

            await service.logFailedLogin('user-123', 'test@example.com', req);

            expect(eventEmitter.emit).toHaveBeenCalledTimes(1);
            const [eventName, eventPayload] = eventEmitter.emit.mock.calls[0];
            expect(eventName).toBe('auth.failed');
            expect(eventPayload).toBeInstanceOf(AuthFailedEvent);
            expect(eventPayload.userId).toBe('user-123');
            expect(eventPayload.email).toBe('test@example.com');
            expect(eventPayload.failureType).toBe(AuditAction.LOGIN_FAILED);
            expect(eventPayload.reason).toBe('Invalid password');
        });

        it('should handle null userId for unknown users', async () => {
            const req = createMockRequest();

            await service.logFailedLogin(null, 'unknown@example.com', req);

            expect(authLogRepository.createAuthLog).toHaveBeenCalledTimes(1);
            const callArgs = authLogRepository.createAuthLog.mock.calls[0][0];
            expect(callArgs.userId).toBeNull();
            expect(callArgs.type).toBe(AuthLogType.INVALID_PASSWORD);
        });

        it('should include fingerprint from device signature', async () => {
            const req = createMockRequest();

            await service.logFailedLogin('user-123', 'test@example.com', req);

            expect(authLogRepository.createAuthLog).toHaveBeenCalledTimes(1);
            const callArgs = authLogRepository.createAuthLog.mock.calls[0][0];
            expect(callArgs.fingerprint).toBe('fp-abc123');
        });
    });

    describe('logInvalidMfaCode', () => {
        it('should create auth log for invalid MFA code', async () => {
            const req = createMockRequest();

            await service.logInvalidMfaCode('user-123', req);

            expect(authLogRepository.createAuthLog).toHaveBeenCalledTimes(1);
            const callArgs = authLogRepository.createAuthLog.mock.calls[0][0];
            expect(callArgs.userId).toBe('user-123');
            expect(callArgs.type).toBe(AuthLogType.INVALID_MFA_CODE);
        });

        it('should emit auth.failed event with MFA_FAILED action', async () => {
            const req = createMockRequest();

            await service.logInvalidMfaCode('user-123', req);

            expect(eventEmitter.emit).toHaveBeenCalledTimes(1);
            const [eventName, eventPayload] = eventEmitter.emit.mock.calls[0];
            expect(eventName).toBe('auth.failed');
            expect(eventPayload).toBeInstanceOf(AuthFailedEvent);
            expect(eventPayload.userId).toBe('user-123');
            expect(eventPayload.failureType).toBe(AuditAction.MFA_FAILED);
        });
    });

    describe('logInvalidDeviceVerification', () => {
        it('should create auth log for invalid device verification', async () => {
            const req = createMockRequest();

            await service.logInvalidDeviceVerification('user-123', req);

            expect(authLogRepository.createAuthLog).toHaveBeenCalledTimes(1);
            const callArgs = authLogRepository.createAuthLog.mock.calls[0][0];
            expect(callArgs.userId).toBe('user-123');
            expect(callArgs.type).toBe(AuthLogType.INVALID_DEVICE_VERIFICATION);
        });

        it('should emit auth.failed event', async () => {
            const req = createMockRequest();

            await service.logInvalidDeviceVerification('user-123', req);

            expect(eventEmitter.emit).toHaveBeenCalledTimes(1);
            const [eventName, eventPayload] = eventEmitter.emit.mock.calls[0];
            expect(eventName).toBe('auth.failed');
            expect(eventPayload).toBeInstanceOf(AuthFailedEvent);
            expect(eventPayload.userId).toBe('user-123');
            expect(eventPayload.failureType).toBe(AuditAction.DEVICE_VERIFICATION_FAILED);
        });
    });

    describe('logPasswordMigrationFailure', () => {
        it('should create auth log with error details', async () => {
            const req = createMockRequest();
            const error = new Error('Migration failed');

            await service.logPasswordMigrationFailure('user-123', req, error);

            expect(authLogRepository.createAuthLog).toHaveBeenCalledTimes(1);
            const callArgs = authLogRepository.createAuthLog.mock.calls[0][0];
            expect(callArgs.userId).toBe('user-123');
            expect(callArgs.type).toBe(AuthLogType.PASSWORD_MIGRATION_FAILED);

            // Verify error details
            expect(callArgs.details).toBeDefined();
            expect(callArgs.details!.error.message).toBe('Migration failed');
            expect(callArgs.details!.error.name).toBe('Error');

            // Verify migration context
            expect(callArgs.details!.migrationContext).toBeDefined();
            expect(typeof callArgs.details!.migrationContext.timestamp).toBe('string');
        });

        it('should not emit auth.failed event', async () => {
            const req = createMockRequest();
            const error = new Error('Migration error');

            await service.logPasswordMigrationFailure('user-123', req, error);

            expect(eventEmitter.emit).not.toHaveBeenCalled();
        });
    });
});

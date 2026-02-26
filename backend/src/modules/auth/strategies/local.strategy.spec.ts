import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { LocalStrategy } from './local.strategy';
import { AuthService } from '../services';
import { createMockRequest, createMockUser } from '../__tests__/test-helpers';

describe('LocalStrategy', () => {
    let strategy: LocalStrategy;
    let authService: jest.Mocked<AuthService>;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                LocalStrategy,
                {
                    provide: AuthService,
                    useValue: {
                        validateUser: jest.fn(),
                    },
                },
            ],
        }).compile();

        strategy = module.get<LocalStrategy>(LocalStrategy);
        authService = module.get(AuthService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(strategy).toBeDefined();
    });

    describe('validate', () => {
        it('should return user when credentials are valid', async () => {
            const user = createMockUser();
            authService.validateUser.mockResolvedValue(user);
            const req = createMockRequest();

            const result = await strategy.validate(req, 'test@example.com', 'password');

            expect(result).toEqual(user);
            expect(authService.validateUser).toHaveBeenCalledWith(
                'test@example.com',
                'password',
                req,
            );
        });

        it('should throw UnauthorizedException when validation returns null', async () => {
            authService.validateUser.mockResolvedValue(null);

            try {
                await strategy.validate(createMockRequest(), 'test@example.com', 'wrong');
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(UnauthorizedException);
            }
        });

        it('should throw UnauthorizedException with "Invalid credentials" message', async () => {
            authService.validateUser.mockResolvedValue(null);

            try {
                await strategy.validate(createMockRequest(), 'test@example.com', 'wrong');
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Invalid credentials');
            }
        });

        it('should pass request object to authService', async () => {
            authService.validateUser.mockResolvedValue(createMockUser());
            const req = createMockRequest({ ip: '10.0.0.1' });

            await strategy.validate(req, 'test@example.com', 'password');

            expect(authService.validateUser).toHaveBeenCalledWith(
                'test@example.com',
                'password',
                req,
            );
        });
    });
});

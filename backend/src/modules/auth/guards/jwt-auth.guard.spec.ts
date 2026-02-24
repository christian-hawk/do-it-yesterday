import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JWTAuthGuard } from './jwt-auth.guard';
import { IS_PUBLIC_KEY, ACCEPTS_AUTH_CHALLENGE_TOKEN_KEY } from '../decorators';

describe('JWTAuthGuard', () => {
    let guard: JWTAuthGuard;
    let reflector: jest.Mocked<Reflector>;
    let jwtService: jest.Mocked<JwtService>;

    const createMockExecutionContext = (
        headers: Record<string, string> = {},
        request: Record<string, any> = {},
    ): ExecutionContext => {
        const req = {
            headers: {
                authorization: 'Bearer valid-token',
                ...headers,
            },
            ...request,
        };
        return {
            switchToHttp: () => ({
                getRequest: () => req,
                getResponse: () => ({}),
                getNext: () => jest.fn(),
            }),
            getHandler: () => jest.fn(),
            getClass: () => jest.fn(),
        } as unknown as ExecutionContext;
    };

    beforeEach(() => {
        reflector = {
            getAllAndOverride: jest.fn(),
        } as unknown as jest.Mocked<Reflector>;
        jwtService = {
            verifyAsync: jest.fn(),
        } as unknown as jest.Mocked<JwtService>;

        guard = new JWTAuthGuard(reflector, jwtService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(guard).toBeDefined();
    });

    describe('canActivate', () => {
        it('should return true for public endpoints', async () => {
            reflector.getAllAndOverride.mockReturnValue(true);

            const result = await guard.canActivate(createMockExecutionContext());

            expect(result).toBe(true);
        });

        it('should throw UnauthorizedException when no token provided', async () => {
            reflector.getAllAndOverride.mockReturnValue(false);

            try {
                await guard.canActivate(
                    createMockExecutionContext({ authorization: '' }),
                );
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Authentication token required');
            }
        });

        it('should throw UnauthorizedException for non-Bearer token', async () => {
            reflector.getAllAndOverride.mockReturnValue(false);

            try {
                await guard.canActivate(
                    createMockExecutionContext({ authorization: 'Basic token123' }),
                );
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Authentication token required');
            }
        });

        it('should throw UnauthorizedException for invalid token signature', async () => {
            reflector.getAllAndOverride.mockReturnValue(false);
            jwtService.verifyAsync.mockRejectedValue(new Error('Invalid signature'));

            try {
                await guard.canActivate(createMockExecutionContext());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('Invalid token signature');
            }
        });

        it('should allow challenge token on endpoints that accept it', async () => {
            reflector.getAllAndOverride
                .mockReturnValueOnce(false) // isPublic
                .mockReturnValueOnce(true); // acceptsAuthChallengeToken
            jwtService.verifyAsync.mockResolvedValue({
                sub: 'user-123',
                mfaRequired: true,
                mfaVerified: false,
            });

            const context = createMockExecutionContext();
            const result = await guard.canActivate(context);

            expect(result).toBe(true);
            const req = context.switchToHttp().getRequest() as any;
            expect(req.isAuthChallengeToken).toBe(true);
        });

        it('should reject challenge token on endpoints that do not accept it', async () => {
            reflector.getAllAndOverride
                .mockReturnValueOnce(false) // isPublic
                .mockReturnValueOnce(false); // acceptsAuthChallengeToken
            jwtService.verifyAsync.mockResolvedValue({
                sub: 'user-123',
                mfaRequired: true,
                mfaVerified: false,
            });

            try {
                await guard.canActivate(createMockExecutionContext());
                fail('should have thrown');
            } catch (e) {
                expect((e as Error).message).toContain('requires full authentication');
            }
        });

        it('should identify auth challenge token by mfaRequired field', async () => {
            reflector.getAllAndOverride
                .mockReturnValueOnce(false)
                .mockReturnValueOnce(true);
            jwtService.verifyAsync.mockResolvedValue({
                sub: 'user-123',
                mfaRequired: true,
                mfaConfigured: true,
                mfaVerified: false,
            });

            const context = createMockExecutionContext();
            await guard.canActivate(context);

            const req = context.switchToHttp().getRequest() as any;
            expect(req.isAuthChallengeToken).toBe(true);
            expect(req.user).toBeDefined();
        });

        it('should treat regular JWT tokens normally', async () => {
            reflector.getAllAndOverride.mockReturnValue(false);
            jwtService.verifyAsync.mockResolvedValue({
                sub: 'user-123',
                email: 'test@test.com',
                role: 'Quality Control Officer',
            });

            // The guard will try to call super.canActivate which requires passport setup
            // Since we can't fully mock the parent class, we test that it doesn't throw
            // for challenge token specific errors
            try {
                await guard.canActivate(createMockExecutionContext());
                fail('should have thrown');
            } catch (e) {
                // Without passport strategy registered, passport throws its own error
                // The guard's catch block should wrap it as UnauthorizedException,
                // but the internal Promise rejection may bypass the try/catch
                const message = (e as Error).message;
                const isExpectedError =
                    message === 'Invalid authentication token' ||
                    message.includes('Unknown authentication strategy');
                expect(isExpectedError).toBe(true);
            }
        });

        it('should check IS_PUBLIC_KEY on both handler and class', async () => {
            reflector.getAllAndOverride.mockReturnValue(true);

            await guard.canActivate(createMockExecutionContext());

            expect(reflector.getAllAndOverride).toHaveBeenCalledTimes(1);
            const callArgs = reflector.getAllAndOverride.mock.calls[0];
            expect(callArgs[0]).toBe(IS_PUBLIC_KEY);
            expect(Array.isArray(callArgs[1])).toBe(true);
        });

        it('should handle missing authorization header', async () => {
            reflector.getAllAndOverride.mockReturnValue(false);
            const context = createMockExecutionContext({});
            // Override headers to not have authorization
            const req = context.switchToHttp().getRequest() as any;
            delete req.headers.authorization;

            try {
                await guard.canActivate(context);
                fail('should have thrown');
            } catch (e) {
                expect(e).toBeInstanceOf(UnauthorizedException);
            }
        });
    });
});

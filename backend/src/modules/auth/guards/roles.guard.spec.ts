import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { UserRole } from '@qc/shared/enums';

describe('RolesGuard', () => {
    let guard: RolesGuard;
    let reflector: jest.Mocked<Reflector>;

    const createMockContext = (user: Record<string, any> | null = null): ExecutionContext =>
        ({
            switchToHttp: () => ({
                getRequest: () => ({ user }),
            }),
            getHandler: () => jest.fn(),
            getClass: () => jest.fn(),
        }) as unknown as ExecutionContext;

    beforeEach(() => {
        reflector = {
            getAllAndOverride: jest.fn(),
        } as unknown as jest.Mocked<Reflector>;
        guard = new RolesGuard(reflector);
    });

    it('should be defined', () => {
        expect(guard).toBeDefined();
    });

    it('should return true when no roles are required', () => {
        reflector.getAllAndOverride.mockReturnValue(undefined);

        const result = guard.canActivate(createMockContext());

        expect(result).toBe(true);
    });

    it('should return true when user has the required role', () => {
        reflector.getAllAndOverride.mockReturnValue([UserRole.SYSTEM_ADMIN]);

        const result = guard.canActivate(
            createMockContext({ role: UserRole.SYSTEM_ADMIN }),
        );

        expect(result).toBe(true);
    });

    it('should return false when user does not have required role', () => {
        reflector.getAllAndOverride.mockReturnValue([UserRole.SYSTEM_ADMIN]);

        const result = guard.canActivate(
            createMockContext({ role: UserRole.QC_OFFICER }),
        );

        expect(result).toBe(false);
    });

    it('should return true when user has one of multiple required roles', () => {
        reflector.getAllAndOverride.mockReturnValue([UserRole.SYSTEM_ADMIN, UserRole.DIRECTOR]);

        const result = guard.canActivate(
            createMockContext({ role: UserRole.DIRECTOR }),
        );

        expect(result).toBe(true);
    });

    it('should return false when user is null', () => {
        reflector.getAllAndOverride.mockReturnValue([UserRole.SYSTEM_ADMIN]);

        const result = guard.canActivate(createMockContext(null));

        expect(result).toBe(false);
    });

    it('should return false when user has no role property', () => {
        reflector.getAllAndOverride.mockReturnValue([UserRole.SYSTEM_ADMIN]);

        const result = guard.canActivate(createMockContext({ email: 'test@test.com' }));

        expect(result).toBe(false);
    });

    it('should check roles on both handler and class level', () => {
        reflector.getAllAndOverride.mockReturnValue(undefined);

        guard.canActivate(createMockContext());

        expect(reflector.getAllAndOverride).toHaveBeenCalledTimes(1);
        const callArgs = reflector.getAllAndOverride.mock.calls[0];
        expect(callArgs[0]).toBe('roles');
        expect(Array.isArray(callArgs[1])).toBe(true);
    });
});

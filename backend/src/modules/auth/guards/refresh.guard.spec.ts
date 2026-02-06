import { RefreshGuard } from './refresh.guard';
import { AuthGuard } from '@nestjs/passport';

describe('RefreshGuard', () => {
    it('should be defined', () => {
        const guard = new RefreshGuard();
        expect(guard).toBeDefined();
    });

    it('should extend AuthGuard with jwt-refresh strategy', () => {
        const guard = new RefreshGuard();
        expect(guard).toBeInstanceOf(AuthGuard('jwt-refresh'));
    });
});

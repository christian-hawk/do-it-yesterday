import { LocalAuthGuard } from './local-auth.guard';
import { AuthGuard } from '@nestjs/passport';

describe('LocalAuthGuard', () => {
    it('should be defined', () => {
        const guard = new LocalAuthGuard();
        expect(guard).toBeDefined();
    });

    it('should extend AuthGuard with local strategy', () => {
        const guard = new LocalAuthGuard();
        expect(guard).toBeInstanceOf(AuthGuard('local'));
    });
});

import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideMockStore, MockStore } from '@ngrx/store/testing';
import { adminGuard } from './admin.guard';
import { createMockUser } from '@/app/+state/auth/testing/auth-test-helpers';
import { initialAuthState } from '@/app/+state/auth/auth.state';

describe('adminGuard', () => {
    let store: MockStore;
    let router: Router;

    function runGuard(): any {
        return TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));
    }

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideMockStore({ initialState: { auth: initialAuthState } }),
                { provide: Router, useValue: { createUrlTree: jasmine.createSpy('createUrlTree').and.callFake((commands: string[]) => ({ toString: () => commands.join('/') } as any)) } },
            ],
        });

        store = TestBed.inject(MockStore);
        router = TestBed.inject(Router);
    });

    it('should allow navigation for SYSTEM_ADMIN users', (done: DoneFn) => {
        store.setState({
            auth: {
                ...initialAuthState,
                user: createMockUser({ role: 'System Administrator' }),
                initialized: true,
            },
        });

        const result$ = runGuard();
        result$.subscribe((result: any) => {
            expect(result).toBe(true);
            done();
        });
    });

    it('should redirect to /profile for non-admin authenticated users', (done: DoneFn) => {
        store.setState({
            auth: {
                ...initialAuthState,
                user: createMockUser({ role: 'Quality Control Officer' }),
                initialized: true,
            },
        });

        const result$ = runGuard();
        result$.subscribe(() => {
            expect(router.createUrlTree).toHaveBeenCalledWith(['/profile']);
            done();
        });
    });

    it('should redirect to /auth/login when no user', (done: DoneFn) => {
        store.setState({
            auth: {
                ...initialAuthState,
                user: null,
                initialized: true,
            },
        });

        const result$ = runGuard();
        result$.subscribe(() => {
            expect(router.createUrlTree).toHaveBeenCalledWith(['/auth/login']);
            done();
        });
    });

    it('should wait for initialization', (done: DoneFn) => {
        store.setState({
            auth: { ...initialAuthState, initialized: false },
        });

        const result$ = runGuard();
        let emitted = false;
        result$.subscribe(() => { emitted = true; });

        setTimeout(() => {
            expect(emitted).toBe(false);

            store.setState({
                auth: {
                    ...initialAuthState,
                    user: createMockUser({ role: 'System Administrator' }),
                    initialized: true,
                },
            });

            setTimeout(() => {
                expect(emitted).toBe(true);
                done();
            }, 50);
        }, 50);
    });
});

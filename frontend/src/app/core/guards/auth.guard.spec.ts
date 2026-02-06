import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { provideMockStore, MockStore } from '@ngrx/store/testing';
import { authGuard } from './auth.guard';
import { createMockUser } from '@/app/+state/auth/testing/auth-test-helpers';
import { initialAuthState } from '@/app/+state/auth/auth.state';

describe('authGuard', () => {
    let store: MockStore;
    let router: Router;

    function runGuard(): any {
        return TestBed.runInInjectionContext(() => authGuard({} as any, {} as any));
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

    it('should allow navigation when user is logged in', (done: DoneFn) => {
        store.setState({
            auth: {
                ...initialAuthState,
                isLoggedIn: true,
                user: createMockUser(),
                initialized: true,
            },
        });

        const result$ = runGuard();
        result$.subscribe((result: boolean | UrlTree) => {
            expect(result).toBe(true);
            done();
        });
    });

    it('should redirect to /auth/login when user is not logged in', (done: DoneFn) => {
        store.setState({
            auth: {
                ...initialAuthState,
                isLoggedIn: false,
                initialized: true,
            },
        });

        const result$ = runGuard();
        result$.subscribe(() => {
            expect(router.createUrlTree).toHaveBeenCalledWith(['/auth/login']);
            done();
        });
    });

    it('should wait for auth initialization before deciding', (done: DoneFn) => {
        // Start uninitialized
        store.setState({
            auth: {
                ...initialAuthState,
                initialized: false,
            },
        });

        const result$ = runGuard();
        let emitted = false;

        result$.subscribe(() => {
            emitted = true;
        });

        // Should not have emitted yet
        setTimeout(() => {
            expect(emitted).toBe(false);

            // Now initialize
            store.setState({
                auth: {
                    ...initialAuthState,
                    isLoggedIn: true,
                    user: createMockUser(),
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

import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideMockStore, MockStore } from '@ngrx/store/testing';
import { publicGuard } from './public.guard';
import { initialAuthState } from '@/app/+state/auth/auth.state';

describe('publicGuard', () => {
    let store: MockStore;
    let router: Router;

    function runGuard(): any {
        return TestBed.runInInjectionContext(() => publicGuard({} as any, {} as any));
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

    it('should allow navigation when user is not logged in', (done: DoneFn) => {
        store.setState({
            auth: {
                ...initialAuthState,
                isLoggedIn: false,
                initialized: true,
            },
        });

        const result$ = runGuard();
        result$.subscribe((result: any) => {
            expect(result).toBe(true);
            done();
        });
    });

    it('should redirect to / when user is logged in', (done: DoneFn) => {
        store.setState({
            auth: {
                ...initialAuthState,
                isLoggedIn: true,
                initialized: true,
            },
        });

        const result$ = runGuard();
        result$.subscribe(() => {
            expect(router.createUrlTree).toHaveBeenCalledWith(['/']);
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
                auth: { ...initialAuthState, isLoggedIn: false, initialized: true },
            });

            setTimeout(() => {
                expect(emitted).toBe(true);
                done();
            }, 50);
        }, 50);
    });
});

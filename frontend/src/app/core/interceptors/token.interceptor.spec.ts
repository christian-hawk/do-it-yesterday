import { TestBed } from '@angular/core/testing';
import {
    HttpRequest,
    HttpHandler,
    HttpResponse,
    HttpErrorResponse,
} from '@angular/common/http';
import { Store } from '@ngrx/store';
import { TokenInterceptor } from './token.interceptor';
import { TokenStorageService } from '@/app/core/services';
import { AuthService } from '@/app/core/services';
import { of, throwError } from 'rxjs';

describe('TokenInterceptor', () => {
    let interceptor: TokenInterceptor;
    let tokenStorage: jasmine.SpyObj<TokenStorageService>;
    let authService: jasmine.SpyObj<AuthService>;
    let store: jasmine.SpyObj<Store>;
    let handler: jasmine.SpyObj<HttpHandler>;

    beforeEach(() => {
        tokenStorage = jasmine.createSpyObj('TokenStorageService', [
            'getAccessToken',
            'getRefreshToken',
            'saveTokens',
            'clearTokens',
        ]);
        tokenStorage.getAccessToken.and.returnValue(null);
        tokenStorage.getRefreshToken.and.returnValue(null);

        authService = jasmine.createSpyObj('AuthService', ['refreshToken']);
        store = jasmine.createSpyObj('Store', ['dispatch']);
        handler = jasmine.createSpyObj('HttpHandler', ['handle']);
        handler.handle.and.returnValue(of(new HttpResponse({ status: 200 })));

        TestBed.configureTestingModule({
            providers: [
                TokenInterceptor,
                { provide: TokenStorageService, useValue: tokenStorage },
                { provide: AuthService, useValue: authService },
                { provide: Store, useValue: store },
            ],
        });

        interceptor = TestBed.inject(TokenInterceptor);
    });

    it('should be created', () => {
        expect(interceptor).toBeTruthy();
    });

    describe('token injection', () => {
        it('should add Authorization header when token exists', (done: DoneFn) => {
            tokenStorage.getAccessToken.and.returnValue('my-token');
            const request = new HttpRequest('GET', '/api/data');

            interceptor.intercept(request, handler).subscribe(() => {
                const passedRequest = handler.handle.calls.mostRecent().args[0] as HttpRequest<any>;
                expect(passedRequest.headers.get('Authorization')).toBe('Bearer my-token');
                done();
            });
        });

        it('should not add Authorization header when no token', (done: DoneFn) => {
            tokenStorage.getAccessToken.and.returnValue(null);
            const request = new HttpRequest('GET', '/api/data');

            interceptor.intercept(request, handler).subscribe(() => {
                const passedRequest = handler.handle.calls.first().args[0] as HttpRequest<any>;
                expect(passedRequest.headers.has('Authorization')).toBe(false);
                done();
            });
        });
    });

    describe('non-401 errors', () => {
        it('should pass through non-401 errors', (done: DoneFn) => {
            handler.handle.and.returnValue(
                throwError(() => new HttpErrorResponse({ status: 500 })),
            );
            const request = new HttpRequest('GET', '/api/data');

            interceptor.intercept(request, handler).subscribe({
                error: (error) => {
                    expect(error.status).toBe(500);
                    done();
                },
            });
        });
    });

    describe('401 error handling', () => {
        it('should not attempt refresh for auth-related requests (login)', (done: DoneFn) => {
            handler.handle.and.returnValue(
                throwError(() => new HttpErrorResponse({ status: 401 })),
            );
            const request = new HttpRequest('POST', 'http://localhost:3000/api/v1/auth/login', null);

            interceptor.intercept(request, handler).subscribe({
                error: () => {
                    expect(authService.refreshToken).not.toHaveBeenCalled();
                    done();
                },
            });
        });

        it('should not attempt refresh for auth-related requests (logout)', (done: DoneFn) => {
            handler.handle.and.returnValue(
                throwError(() => new HttpErrorResponse({ status: 401 })),
            );
            const request = new HttpRequest('POST', 'http://localhost:3000/api/v1/auth/logout', null);

            interceptor.intercept(request, handler).subscribe({
                error: () => {
                    expect(authService.refreshToken).not.toHaveBeenCalled();
                    done();
                },
            });
        });

        it('should not attempt refresh for challenge requests', (done: DoneFn) => {
            handler.handle.and.returnValue(
                throwError(() => new HttpErrorResponse({ status: 401 })),
            );
            const request = new HttpRequest('POST', 'http://localhost:3000/api/v1/auth/challenge/verify', null);

            interceptor.intercept(request, handler).subscribe({
                error: () => {
                    expect(authService.refreshToken).not.toHaveBeenCalled();
                    done();
                },
            });
        });

        it('should not attempt refresh for password requests', (done: DoneFn) => {
            handler.handle.and.returnValue(
                throwError(() => new HttpErrorResponse({ status: 401 })),
            );
            const request = new HttpRequest('POST', 'http://localhost:3000/api/v1/auth/password/change', null);

            interceptor.intercept(request, handler).subscribe({
                error: () => {
                    expect(authService.refreshToken).not.toHaveBeenCalled();
                    done();
                },
            });
        });

        it('should attempt refresh for non-auth 401 errors', (done: DoneFn) => {
            tokenStorage.getRefreshToken.and.returnValue('rt-123');
            handler.handle.and.returnValues(
                throwError(() => new HttpErrorResponse({ status: 401 })),
                of(new HttpResponse({ status: 200 })),
            );
            authService.refreshToken.and.returnValue(
                of({ data: { accessToken: 'new-at', refreshToken: 'new-rt' } } as any),
            );

            const request = new HttpRequest('GET', '/api/data');

            interceptor.intercept(request, handler).subscribe(() => {
                expect(authService.refreshToken).toHaveBeenCalledWith('rt-123');
                expect(tokenStorage.saveTokens).toHaveBeenCalledWith('new-at', 'new-rt');
                done();
            });
        });

        it('should return error when no refresh token available', (done: DoneFn) => {
            tokenStorage.getRefreshToken.and.returnValue(null);
            handler.handle.and.returnValue(
                throwError(() => new HttpErrorResponse({ status: 401 })),
            );

            const request = new HttpRequest('GET', '/api/data');

            interceptor.intercept(request, handler).subscribe({
                error: () => {
                    expect(authService.refreshToken).not.toHaveBeenCalled();
                    done();
                },
            });
        });

        it('should dispatch logout and clear tokens on 403 during refresh', (done: DoneFn) => {
            tokenStorage.getRefreshToken.and.returnValue('rt-123');
            handler.handle.and.returnValue(
                throwError(() => new HttpErrorResponse({ status: 401 })),
            );
            authService.refreshToken.and.returnValue(
                throwError(() => new HttpErrorResponse({ status: 403 })),
            );

            const request = new HttpRequest('GET', '/api/data');

            interceptor.intercept(request, handler).subscribe({
                error: () => {
                    expect(tokenStorage.clearTokens).toHaveBeenCalled();
                    expect(store.dispatch).toHaveBeenCalled();
                    done();
                },
            });
        });

        it('should dispatch refreshTokenSuccess on successful refresh', (done: DoneFn) => {
            tokenStorage.getRefreshToken.and.returnValue('rt-123');
            handler.handle.and.returnValues(
                throwError(() => new HttpErrorResponse({ status: 401 })),
                of(new HttpResponse({ status: 200 })),
            );
            authService.refreshToken.and.returnValue(
                of({ data: { accessToken: 'new-at', refreshToken: 'new-rt' } } as any),
            );

            const request = new HttpRequest('GET', '/api/data');

            interceptor.intercept(request, handler).subscribe(() => {
                expect(store.dispatch).toHaveBeenCalled();
                done();
            });
        });

        it('should not classify non-auth URLs as auth-related', () => {
            // Test through a 401 on a regular endpoint — it should try refresh
            tokenStorage.getRefreshToken.and.returnValue('rt');
            handler.handle.and.returnValues(
                throwError(() => new HttpErrorResponse({ status: 401 })),
                of(new HttpResponse({ status: 200 })),
            );
            authService.refreshToken.and.returnValue(
                of({ data: { accessToken: 'at', refreshToken: 'rt' } } as any),
            );

            const request = new HttpRequest('GET', 'http://localhost:3000/api/v1/shipments');

            interceptor.intercept(request, handler).subscribe(() => {
                expect(authService.refreshToken).toHaveBeenCalled();
            });
        });
    });

    describe('store initialization', () => {
        it('should dispatch refreshTokenSuccess when tokens exist in storage', () => {
            const ts = jasmine.createSpyObj('TokenStorageService', [
                'getAccessToken',
                'getRefreshToken',
                'saveTokens',
                'clearTokens',
            ]);
            ts.getAccessToken.and.returnValue('existing-at');
            ts.getRefreshToken.and.returnValue('existing-rt');
            const s = jasmine.createSpyObj('Store', ['dispatch']);

            // Create new interceptor with tokens present
            new TokenInterceptor(ts, authService, s);

            expect(s.dispatch).toHaveBeenCalled();
        });

        it('should not dispatch when no tokens in storage', () => {
            const ts = jasmine.createSpyObj('TokenStorageService', [
                'getAccessToken',
                'getRefreshToken',
                'saveTokens',
                'clearTokens',
            ]);
            ts.getAccessToken.and.returnValue(null);
            ts.getRefreshToken.and.returnValue(null);
            const s = jasmine.createSpyObj('Store', ['dispatch']);

            new TokenInterceptor(ts, authService, s);

            expect(s.dispatch).not.toHaveBeenCalled();
        });
    });
});

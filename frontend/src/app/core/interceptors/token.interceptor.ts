import * as AuthActions from '@/app/+state/auth/auth.actions';
import { TokenStorageService } from '@/app/core/services';
import { AuthService } from '@/app/core/services';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { APP_CONFIG } from '@environments/environment';
import { Store } from '@ngrx/store';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { catchError, filter, finalize, map, switchMap, take } from 'rxjs/operators';

@Injectable()
export class TokenInterceptor implements HttpInterceptor {
    private isRefreshing = false;
    private refreshTokenSubject: BehaviorSubject<string | null> = new BehaviorSubject<string | null>(null);
    private stateInitialized = false;

    constructor(
        private tokenStorage: TokenStorageService,
        private authService: AuthService,
        private store: Store,
    ) {
        this.initializeStoreState();
    }

    private initializeStoreState(): void {
        const accessToken = this.tokenStorage.getAccessToken();
        const refreshToken = this.tokenStorage.getRefreshToken();
        if (accessToken && refreshToken && !this.stateInitialized) {
            console.log('TokenInterceptor: Synchronizing tokens to store');
            this.store.dispatch(
                AuthActions.refreshTokenSuccess({
                    accessToken,
                    refreshToken
                })
            );
            this.stateInitialized = true;
        }
    }

    intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
        this.initializeStoreState();
        const accessToken = this.tokenStorage.getAccessToken();
        if (accessToken) {
            request = this.addTokenHeader(request, accessToken);
        }
        return next.handle(request).pipe(
            catchError((error) => {
                if (error instanceof HttpErrorResponse && error.status === 401) {
                    if (this.isAuthRelatedRequest(request)) {
                        return throwError(() => error);
                    }
                    return this.handle401Error(request, next);
                }
                return throwError(() => error);
            }),
        );
    }

    private isAuthRelatedRequest(request: HttpRequest<any>): boolean {
        const url = request.url;
        const apiUrl = APP_CONFIG.apiUrl;
        const authBaseUrl = `${apiUrl}/auth`;
        if (!url.startsWith(authBaseUrl)) {
            return false;
        }
        const pathAfterAuth = url.slice(authBaseUrl.length);
        const excludePatterns = [/^\/login/, /^\/logout/, /^\/challenge/, /^\/password/];
        const isExcluded = excludePatterns.some((pattern) => pattern.test(pathAfterAuth));
        return isExcluded;
    }

    private addTokenHeader(request: HttpRequest<any>, token: string): HttpRequest<any> {
        return request.clone({
            setHeaders: {
                Authorization: `Bearer ${token}`,
            },
        });
    }

    private handle401Error(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
        if (this.isAuthRelatedRequest(request)) {
            return throwError(() => new Error('Auth request unauthorized'));
        }
        const refreshToken = this.tokenStorage.getRefreshToken();
        if (!refreshToken) {
            this.store.dispatch(AuthActions.logout());
            return throwError(() => new Error('No refresh token available'));
        }
        if (!this.isRefreshing) {
            this.isRefreshing = true;
            this.refreshTokenSubject.next(null);
            return this.authService.refreshToken(refreshToken).pipe(
                map(response => response.data),
                switchMap(({ accessToken, refreshToken }) => {
                    if (accessToken && refreshToken) {
                        this.tokenStorage.saveTokens(accessToken, refreshToken);
                        this.refreshTokenSubject.next(accessToken);
                        this.store.dispatch(AuthActions.refreshTokenSuccess({ accessToken, refreshToken }));
                        return next.handle(this.addTokenHeader(request, accessToken));
                    } else {
                        throw new Error('Invalid token response');
                    }
                }),
                catchError((error) => {
                    console.error('Refresh token request failed', error);
                    this.store.dispatch(AuthActions.logout());
                    return throwError(() => error);
                }),
                finalize(() => {
                    this.isRefreshing = false;
                }),
            );
        } else {
            return this.refreshTokenSubject.pipe(
                filter((token) => token !== null),
                take(1),
                switchMap((token) => {
                    return next.handle(this.addTokenHeader(request, token!));
                }),
                catchError(error => {
                    console.error('Error waiting for token refresh result', error);
                    return throwError(() => error);
                })
            );
        }
    }
}

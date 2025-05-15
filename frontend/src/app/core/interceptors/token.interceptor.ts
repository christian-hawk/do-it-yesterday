import { Injectable } from '@angular/core';
import {
    HttpRequest,
    HttpHandler,
    HttpEvent,
    HttpInterceptor,
    HttpErrorResponse,
} from '@angular/common/http';
import { Observable, throwError, BehaviorSubject, of } from 'rxjs';
import { catchError, filter, take, switchMap, finalize } from 'rxjs/operators';
import { Store } from '@ngrx/store';
import { TokenStorageService } from '@/app/core/services';
import * as AuthActions from '@/app/+state/auth/auth.actions';
import { APP_CONFIG } from '@environments/environment';

@Injectable()
export class TokenInterceptor implements HttpInterceptor {
    private isRefreshing = false;
    private refreshTokenSubject: BehaviorSubject<string | null> = new BehaviorSubject<string | null>(null);

    constructor(
        private tokenStorage: TokenStorageService,
        private store: Store
    ) {}

    intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
        const accessToken = this.tokenStorage.getAccessToken();

        if (accessToken) {
            request = this.addTokenHeader(request, accessToken);
        }

        return next.handle(request).pipe(
            catchError(error => {
                if (error instanceof HttpErrorResponse && error.status === 401) {
                    if (this.isAuthRelatedRequest(request)) {
                        console.log('Auth related request detected, not triggering token refresh:', request.url);
                        return throwError(() => error);
                    }
                    
                    return this.handle401Error(request, next);
                }

                return throwError(() => error);
            })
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

        const excludePatterns = [
            /^\/login/,          // Login
            /^\/logout/,         // Logout
            /^\/challenge/,      // Challenge endpoints
            /^\/password/        // Password reset/recovery
        ];

        return excludePatterns.some(pattern => pattern.test(pathAfterAuth));
    }

    private addTokenHeader(request: HttpRequest<any>, token: string): HttpRequest<any> {
        return request.clone({
            setHeaders: {
                Authorization: `Bearer ${token}`
            }
        });
    }

    private handle401Error(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
        if (this.isAuthRelatedRequest(request)) {
            return throwError(() => new Error('Auth request unauthorized'));
        }
        
        if (!this.isRefreshing) {
            this.isRefreshing = true;
            this.refreshTokenSubject.next(null);

            console.log('Attempting token refresh due to 401 error');

            this.store.dispatch(AuthActions.refreshToken());

            return this.tokenStorage.tokens$.pipe(
                filter(tokens => !!tokens.accessToken),
                take(1),
                switchMap(tokens => {
                    console.log('Token refresh successful, continuing with request');
                    this.refreshTokenSubject.next(tokens.accessToken!);
                    return next.handle(this.addTokenHeader(request, tokens.accessToken!));
                }),
                finalize(() => {
                    this.isRefreshing = false;
                })
            );
        } else {
            return this.refreshTokenSubject.pipe(
                filter(token => token !== null),
                take(1),
                switchMap(token => {
                    return next.handle(this.addTokenHeader(request, token!));
                })
            );
        }
    }
}
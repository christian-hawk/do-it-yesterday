import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { catchError, switchMap, throwError } from 'rxjs';

export const tokenInterceptor: HttpInterceptorFn = (req, next) => {
    const authService = inject(AuthService);

    if (req.url.includes('/auth/login') || req.url.includes('/auth/refresh')) {
        return next(req);
    }

    const accessToken = authService.getAccessToken();
    if (accessToken) {
        req = addBearerToken(req, accessToken);
    }

    return next(req).pipe(
        catchError((error) => {
            if (error.status === 401 && !req.url.includes('/auth/refresh')) {
                return authService.refreshToken().pipe(
                    switchMap((tokens) => {
                        const newReq = addBearerToken(req, tokens.accessToken);
                        return next(newReq);
                    }),
                    catchError((refreshError) => {
                        authService.logout();
                        return throwError(() => refreshError);
                    }),
                );
            }

            return throwError(() => error);
        }),
    );
};

function addBearerToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
    return req.clone({
        setHeaders: {
            Authorization: `Bearer ${token}`,
        },
    });
}

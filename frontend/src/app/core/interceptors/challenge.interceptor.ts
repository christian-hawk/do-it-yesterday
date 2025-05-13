import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

export const challengeInterceptor: HttpInterceptorFn = (req, next) => {
    const authService = inject(AuthService);

    if (req.url.includes('/api/v1/auth/challenge') || req.url.includes('/api/v1/auth/login/complete')) {
        const authChallengeToken = authService.getAuthChallengeToken();

        if (authChallengeToken) {
            req = addChallengeToken(req, authChallengeToken);
        }
    }

    return next(req);
};

function addChallengeToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
    return req.clone({
        setHeaders: {
            Authorization: `Bearer ${token}`,
        },
    });
}

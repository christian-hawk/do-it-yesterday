import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { UserService } from '../services/user.service';
import { map, catchError, of } from 'rxjs';

export function adminGuard() {
    const authService = inject(AuthService);
    const userService = inject(UserService);
    const router = inject(Router);

    if (!authService.isAuthenticated()) {
        return router.parseUrl('/auth/login');
    }

    return userService.getProfile().pipe(
        map((user) => {
            if (user.role === 'Admin') {
                return true;
            }
            return router.parseUrl('/profile');
        }),
        catchError(() => {
            return of(router.parseUrl('/profile'));
        }),
    );
}

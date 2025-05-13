import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Injectable({ providedIn: 'root' })
export class AuthGuard {
    readonly #authService = inject(AuthService);
    readonly #router = inject(Router);

    canActivate() {
        if (this.#authService.isAuthenticated()) {
            return true;
        }

        return this.#router.parseUrl('/auth/login');
    }
}

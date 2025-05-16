import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { map, filter, take, switchMap, tap, withLatestFrom } from 'rxjs/operators';
import { Observable, combineLatest } from 'rxjs';
import { AuthSelectors } from '@/app/+state/auth';
import { selectIsLoggedIn } from '@/app/+state/auth/auth.selectors';

@Injectable({ providedIn: 'root' })
export class AuthGuard {
    readonly #store = inject(Store);
    readonly #router = inject(Router);

    canActivate() {
        return this.#store.select(AuthSelectors.selectAuthInitialized).pipe(
            filter(initialized => initialized),
            take(1),
            tap(() => console.log('Auth initialized')),
            switchMap(() => 
                combineLatest([
                    this.#store.select(selectIsLoggedIn),
                    this.#store.select(AuthSelectors.selectUser),
                    this.#store.select(AuthSelectors.selectAuthState)
                ])
            ),
            take(1),
            tap(([isLoggedIn, user, authState]) => {
                console.log('Auth guard state:', {
                    isLoggedIn,
                    hasUser: !!user,
                    user,
                    hasTokens: !!authState.tokens?.accessToken,
                    accessTokenExists: !!authState.tokens?.accessToken,
                    refreshTokenExists: !!authState.tokens?.refreshToken
                });
            }),
            map(([isLoggedIn]) => {
                if (isLoggedIn) {
                    return true;
                }
                console.log('Redirecting to login');
                return this.#router.createUrlTree(['/auth/login']);
            })
        );
    }
}
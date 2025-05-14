import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { map, filter, take, switchMap } from 'rxjs/operators';
import { Observable } from 'rxjs';
import { AuthSelectors } from '@/app/+state/auth';
import { selectIsLoggedIn } from '@/app/+state/auth/auth.selectors';

@Injectable({ providedIn: 'root' })
export class AuthGuard {
    readonly #store = inject(Store);
    readonly #router = inject(Router);

    canActivate() {
        return this.#store.select(selectIsLoggedIn).pipe(
            take(1),
            map((isLoggedIn) => {
                if (isLoggedIn) {
                    return true;
                }
                console.log('REDIRECT TO LOGIN')
                return this.#router.createUrlTree(['/auth/login']);
            }),
        );
    }
    
    private waitForAuthInitialized(): Observable<boolean> {
        return this.#store.select(AuthSelectors.selectAuthInitialized).pipe(
            filter(initialized => initialized),
            take(1),
            switchMap(() => this.#store.select(AuthSelectors.selectIsLoggedIn).pipe(take(1)))
        );
    }
}
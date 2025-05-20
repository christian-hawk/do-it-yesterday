import { AuthSelectors } from '@/app/+state/auth';
import { selectIsLoggedIn } from '@/app/+state/auth/auth.selectors';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { combineLatest } from 'rxjs';
import { filter, map, switchMap, take } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class PublicGuard {
    readonly #store = inject(Store);
    readonly #router = inject(Router);

    canActivate() {
        return this.#store.select(AuthSelectors.selectAuthInitialized).pipe(
            filter((initialized) => initialized),
            take(1),
            switchMap(() => combineLatest([this.#store.select(selectIsLoggedIn)])),
            take(1),
            map(([isLoggedIn]) => {
                if (!isLoggedIn) {
                    return true;
                }
                return this.#router.createUrlTree(['/']);
            }),
        );
    }
} 
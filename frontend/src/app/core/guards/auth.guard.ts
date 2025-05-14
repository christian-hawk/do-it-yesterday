import { selectIsLoggedIn } from '@/app/+state/auth/auth.selectors';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { map, take } from 'rxjs/operators';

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
}
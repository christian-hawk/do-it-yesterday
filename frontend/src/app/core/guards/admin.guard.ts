import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { UserRole } from '@qc/shared';
import { Observable } from 'rxjs';
import { map, take, filter, switchMap } from 'rxjs/operators';
import { AuthSelectors } from '@/app/+state/auth';

export const adminGuard: CanActivateFn = () => {
    const store = inject(Store);
    const router = inject(Router);

    return store.select(AuthSelectors.selectUser).pipe(
        take(1),
        map((user) => {
            if (user && user.role === UserRole.ADMIN) {
                return true;
            }
            if (user) {
                return router.createUrlTree(['/profile']);
            }
            return router.createUrlTree(['/auth/login']);
        }),
    );
};

function waitForAuthInitialized(store: Store): Observable<boolean> {
    return store.select(AuthSelectors.selectAuthInitialized).pipe(
        filter(initialized => initialized),
        take(1)
    );
}

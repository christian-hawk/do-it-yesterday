import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Store } from '@ngrx/store';
import { AuthActions, AuthSelectors } from '@/app/+state/auth';
import { AsyncPipe } from '@angular/common';
import { UserRole } from '@qc/shared';
import { AuthenticatedLayoutComponent } from './shared/layouts/authenticated-layout.component';
import { UnauthenticatedLayoutComponent } from './shared/layouts/unauthenticated-layout.component';
import { map, Observable, of, switchMap, take, filter } from 'rxjs';
import { TokenStorageService } from './core/services';

@Component({
    selector: 'app-root',
    standalone: true,
    imports: [CommonModule, RouterOutlet, AsyncPipe, AuthenticatedLayoutComponent, UnauthenticatedLayoutComponent],
    template: `
        <ng-container *ngIf="appInitialized$ | async; else loading">
            <ng-container *ngIf="user$ | async as user; else unauthenticated">
                <app-authenticated-layout [userEmail]="user.email" [isAdmin]="user.role === UserRole.ADMIN">
                    <router-outlet></router-outlet>
                </app-authenticated-layout>
            </ng-container>

            <ng-template #unauthenticated>
                <app-unauthenticated-layout>
                    <router-outlet></router-outlet>
                </app-unauthenticated-layout>
            </ng-template>
        </ng-container>

        <ng-template #loading>
            <div class="fixed inset-0 flex items-center justify-center bg-white">
                <div class="text-center">
                    <div
                        class="w-16 h-16 border-4 border-t-blue-500 border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin mx-auto"
                    ></div>
                    <p class="mt-4 text-gray-700">Loading...</p>
                </div>
            </div>
        </ng-template>
    `,
})
export class AppComponent implements OnInit {
    readonly #store = inject(Store);
    readonly #tokenStorage = inject(TokenStorageService);
    readonly #destroyRef = inject(DestroyRef);
    user$ = this.#store.select(AuthSelectors.selectUser);
    appInitialized$ = this.#store.select(AuthSelectors.selectAuthInitialized);

    ngOnInit(): void {
        this.#store.dispatch(AuthActions.initAuthFromStorage());

        // Listen for user state changes
        this.user$.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe((user) => {
            const accessToken = this.#tokenStorage.getAccessToken();
            if (!user && accessToken) {
                this.#store.dispatch(AuthActions.loadUserProfile());
            } else if (!user && !accessToken) {
                this.#store.dispatch(AuthActions.AppLoaded());
            }
        });

        // Listen for token changes
        this.#tokenStorage.tokens$.pipe(
            takeUntilDestroyed(this.#destroyRef),
            filter(tokens => !!tokens.accessToken)
        ).subscribe(tokens => {
            this.user$.pipe(take(1)).subscribe(user => {
                if (!user) {
                    this.#store.dispatch(AuthActions.loadUserProfile());
                }
            });
        });
    }

    protected readonly UserRole = UserRole;
}

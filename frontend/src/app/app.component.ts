import { NavigationComponent, UserMenuComponent } from '@/app/core/components';
import { SseService } from '@/app/core/services/sse.service';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterOutlet } from '@angular/router';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { Store } from '@ngrx/store';
import { AuthActions, AuthSelectors } from '@/app/+state/auth';
import { AsyncPipe } from '@angular/common';
import { UserRole } from '@qc/shared';
import { take, filter } from 'rxjs';
import { TokenStorageService } from './core/services';
import { APP_CONFIG } from '@environments/environment';

@Component({
    selector: 'qc-root',
    standalone: true,
    imports: [
        CommonModule,
        RouterOutlet,
        AsyncPipe,
        RouterLink,
        NavigationComponent,
        NgOptimizedImage,
        UserMenuComponent,
    ],
    template: `
        <ng-container *ngIf="appInitialized$ | async; else loading">
            <ng-container *ngIf="user$ | async as user; else unauthenticated">
                <div class="flex h-screen w-full">
                    <div
                        *ngIf="isMobileMenuOpen"
                        class="fixed inset-0 bg-black/20 z-40 lg:hidden"
                        (click)="closeMobileMenu()"
                    ></div>
                    <aside
                        class="w-64 bg-lime-500 py-6 flex-shrink-0 flex flex-col transition-transform duration-300 ease-in-out z-50"
                        [class.fixed]="true"
                        [class.inset-y-0]="true"
                        [class.left-0]="true"
                        [class.-translate-x-full]="!isMobileMenuOpen"
                        [class.translate-x-0]="isMobileMenuOpen"
                        [class.lg:translate-x-0]="true"
                        [class.lg:static]="true"
                        [class.lg:inset-0]="false"
                    >
                        <a routerLink="/">
                            <img
                                ngSrc="logo-horizontal-reverse-tall.png"
                                width="160"
                                height="90"
                                alt="Q&C Services"
                                class="mx-6"
                                priority
                            />
                        </a>
                        <qc-navigation class="flex-grow" (closeMenu)="closeMobileMenu()" />
                        <qc-user-menu class="mx-6" />
                    </aside>

                    <main class="flex-grow overflow-auto">
                        <header class="lg:hidden bg-lime-500 px-4 py-3 flex items-center justify-between">
                            <button (click)="toggleMobileMenu()" class="p-2 text-gray-600" aria-label="Open menu">
                                <svg class="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        stroke-width="2"
                                        d="M4 6h16M4 12h16M4 18h16"
                                    />
                                </svg>
                            </button>
                        </header>
                        <router-outlet />
                    </main>
                </div>
            </ng-container>

            <ng-template #unauthenticated>
                <router-outlet />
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
    readonly #sseService = inject(SseService);
    user$ = this.#store.select(AuthSelectors.selectUser);
    appInitialized$ = this.#store.select(AuthSelectors.selectAuthInitialized);

    isMobileMenuOpen = false;

    ngOnInit(): void {
        const accessToken = this.#tokenStorage.getAccessToken();
        const refreshToken = this.#tokenStorage.getRefreshToken();

        if (accessToken && refreshToken) {
            console.log('Synchronizing tokens from localStorage to store');
            this.#store.dispatch(
                AuthActions.refreshTokenSuccess({
                    accessToken,
                    refreshToken,
                }),
            );
        }

        this.#store.dispatch(AuthActions.initAuthFromStorage());

        this.user$.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe((user) => {
            const accessToken = this.#tokenStorage.getAccessToken();
            if (!user && accessToken) {
                this.#store.dispatch(AuthActions.loadUserProfile());
            } else if (!user && !accessToken) {
                this.#store.dispatch(AuthActions.appLoaded());
            }
        });

        this.#tokenStorage.tokens$
            .pipe(
                takeUntilDestroyed(this.#destroyRef),
                filter((tokens) => !!tokens.accessToken),
            )
            .subscribe((tokens) => {
                this.user$.pipe(take(1)).subscribe((user) => {
                    if (!user) {
                        this.#store.dispatch(AuthActions.loadUserProfile());
                    }
                });
            });

        if (APP_CONFIG.debug) {
            this.#sseService.connect();
        }
    }

    toggleMobileMenu(): void {
        this.isMobileMenuOpen = !this.isMobileMenuOpen;
    }

    closeMobileMenu(): void {
        this.isMobileMenuOpen = false;
    }

    protected readonly UserRole = UserRole;
}

import { NavigationComponent, UserMenuComponent, NotificationBellComponent } from '@/app/core/components';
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
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { NotificationWebSocketService } from '@/app/core/services/notification-websocket.service';
import { Notification, NotificationType } from '@/app/shared/interfaces/notification.interface';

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
        NotificationBellComponent,
        ToastModule,
    ],
    template: `
        <ng-container *ngIf="appInitialized$ | async; else loading">
            <ng-container *ngIf="user$ | async as user; else unauthenticated">
                <div class="flex min-h-screen w-full overflow-x-hidden">
                    <div
                        *ngIf="isMobileMenuOpen"
                        class="fixed inset-0 bg-black/20 z-40 lg:hidden"
                        (click)="closeMobileMenu()"
                    ></div>
                    <aside
                        class="w-64 bg-lime-500 py-6 flex-shrink-0 flex flex-col transition-transform duration-300 ease-in-out z-50 fixed inset-y-0 left-0"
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
                        <qc-navigation class="flex-grow overflow-y-auto" (closeMenu)="closeMobileMenu()" />
                        <qc-user-menu class="mx-6" />
                    </aside>

                    <main class="flex-grow w-full min-h-screen overflow-x-hidden ml-64">
                        <header class="bg-white border-b px-4 py-3 flex items-center justify-between">
                            <button (click)="toggleMobileMenu()" class="p-2 text-gray-600 lg:hidden" aria-label="Open menu">
                                <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        stroke-width="2"
                                        d="M4 6h16M4 12h16M4 18h16"
                                    />
                                </svg>
                            </button>
                            <div class="flex-1"></div>
                            <qc-notification-bell />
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

        <p-toast key="global" position="bottom-right" />
    `,
})
export class AppComponent implements OnInit {
    readonly #store = inject(Store);
    readonly #tokenStorage = inject(TokenStorageService);
    readonly #messageService = inject(MessageService);
    readonly #notificationWsService = inject(NotificationWebSocketService);
    readonly #destroyRef = inject(DestroyRef);
    user$ = this.#store.select(AuthSelectors.selectUser);
    appInitialized$ = this.#store.select(AuthSelectors.selectAuthInitialized);

    isMobileMenuOpen = false;

    ngOnInit(): void {
        this.#notificationWsService.onNotificationReceived
            .pipe(takeUntilDestroyed(this.#destroyRef))
            .subscribe((notification: Notification) => {
                if (
                    notification.type !== NotificationType.DOCUMENT_PROCESSING_COMPLETED &&
                    notification.type !== NotificationType.DOCUMENT_PROCESSING_FAILED &&
                    notification.type !== NotificationType.DOCUMENT_PROCESSING_REJECTED &&
                    notification.type !== NotificationType.DOCUMENT_PROCESSING_STALLED
                ) {
                    return;
                }

                const entityType = notification.metadata?.entityType as string | undefined;
                const label =
                    entityType === 'APPROVED_CARRIER'
                        ? 'Approved Carrier'
                        : entityType === 'FINISHED_PRODUCT_SPECIFICATION'
                            ? 'Finished Product Specification'
                            : entityType === 'CIR'
                                ? 'CIR'
                                : 'MPD';

                if (notification.type === NotificationType.DOCUMENT_PROCESSING_COMPLETED) {
                    this.#messageService.add({
                        key: 'global',
                        severity: 'success',
                        summary: 'Document Processed',
                        detail: notification.message || `${label} processing completed successfully`,
                        life: 5000,
                    });
                    return;
                }

                if (notification.type === NotificationType.DOCUMENT_PROCESSING_STALLED) {
                    this.#messageService.add({
                        key: 'global',
                        severity: 'warn',
                        summary: 'Processing Delayed',
                        detail: notification.message || `${label} processing is taking longer than expected.`,
                        life: 7000,
                    });
                    return;
                }

                this.#messageService.add({
                    key: 'global',
                    severity: 'error',
                    summary: 'Processing Failed',
                    detail: notification.message || `${label} processing failed. Please try again.`,
                    life: 7000,
                });
            });

        const accessToken = this.#tokenStorage.getAccessToken();
        const refreshToken = this.#tokenStorage.getRefreshToken();

        if (accessToken && refreshToken) {
            this.#store.dispatch(
                AuthActions.refreshTokenSuccess({
                    accessToken,
                    refreshToken,
                }),
            );
        }

        window.addEventListener('error', (event) => {
            console.error('GLOBAL ERROR CAUGHT - ɵcmp error:', event.error);
            console.error('Stack trace:', event.error.stack);
            console.error('Event:', event);
        });

        window.addEventListener('unhandledrejection', (event) => {
            console.error('GLOBAL PROMISE REJECTION - ɵcmp error:', event.reason);
            console.error('Stack trace:', event.reason.stack);
            console.error('Event:', event);
        });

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
    }

    toggleMobileMenu(): void {
        this.isMobileMenuOpen = !this.isMobileMenuOpen;
    }

    closeMobileMenu(): void {
        this.isMobileMenuOpen = false;
    }

    protected readonly UserRole = UserRole;
}

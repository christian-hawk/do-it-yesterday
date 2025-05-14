import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Store } from '@ngrx/store';
import { AuthService } from '../../core/services/auth.service';
import { ButtonModule } from 'primeng/button';
import { MenuModule } from 'primeng/menu';
import { MenuItem } from 'primeng/api';
import { Router } from '@angular/router';
import { AuthActions } from '@/app/+state/auth';

@Component({
    selector: 'app-authenticated-layout',
    standalone: true,
    imports: [CommonModule, RouterModule, ButtonModule, MenuModule],
    template: `
        <div class="min-h-screen bg-gray-100 flex flex-col">
            <header class="bg-white shadow-sm z-10">
                <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
                    <div class="flex items-center">
                        <h1 class="text-2xl font-semibold text-gray-900">Q&C App</h1>
                        <nav class="ml-10 flex space-x-8">
                            <a
                                routerLink="/profile"
                                routerLinkActive="text-blue-600 border-b-2 border-blue-600"
                                class="text-gray-700 hover:text-gray-900 px-3 py-2 text-sm font-medium"
                            >
                                Home
                            </a>
                            <a
                                *ngIf="isAdmin"
                                routerLink="/admin"
                                routerLinkActive="text-blue-600 border-b-2 border-blue-600"
                                class="text-gray-700 hover:text-gray-900 px-3 py-2 text-sm font-medium"
                            >
                                Admin Panel
                            </a>
                        </nav>
                    </div>

                    <div class="flex items-center space-x-4">
                        <span class="text-gray-700">{{ userEmail }}</span>
                        <button
                            pButton
                            icon="pi pi-user"
                            class="p-button-rounded p-button-text"
                            (click)="menu.toggle($event)"
                        ></button>
                        <p-menu #menu [popup]="true" [model]="menuItems"></p-menu>
                    </div>
                </div>
            </header>

            <main class="flex-grow">
                <ng-content></ng-content>
            </main>

            <footer class="bg-white border-t border-gray-200 py-4 mt-auto">
                <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <p class="text-sm text-gray-500 text-center">© 2025 Q&C Application. All rights reserved.</p>
                </div>
            </footer>
        </div>
    `,
})
export class AuthenticatedLayoutComponent {
    readonly #authService = inject(AuthService);

    readonly #router = inject(Router);
    readonly #store = inject(Store);

    @Input() userEmail = '';
    @Input() isAdmin = false;

    menuItems: MenuItem[] = [
        {
            label: 'Profile',
            icon: 'pi pi-user',
            command: () => this.#router.navigate(['/profile']),
        },
        {
            label: 'Security Settings',
            icon: 'pi pi-lock',
            command: () => this.#router.navigate(['/profile/security']),
        },
        {
            separator: true,
        },
        {
            label: 'Logout',
            icon: 'pi pi-sign-out',
            command: () => {
                this.#store.dispatch(AuthActions.logout());
            },
        },
    ];
}

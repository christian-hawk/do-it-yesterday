import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Store } from '@ngrx/store';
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
        <div class="flex h-screen w-full bg-gray-100">
            <aside class="w-64 bg-white border-r border-gray-200 flex-shrink-0 flex flex-col">
                <div class="p-4 border-b border-gray-200">
                    <h1 class="text-2xl font-semibold text-gray-900">Q&C App</h1>
                </div>

                <nav class="flex-grow p-4 space-y-6">
                    <div>
                        <h2 class="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Navigation</h2>
                        <div class="space-y-1">
                            <a
                                routerLink="/profile"
                                routerLinkActive="bg-gray-100 text-gray-900"
                                class="group flex items-center px-2 py-2 text-sm font-medium rounded-md text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                            >
                                <i class="pi pi-home mr-3 text-gray-500"></i>
                                Home
                            </a>

                            <div *ngIf="isAdmin" class="pt-2">
                                <div
                                    (click)="toggleAdminMenu()"
                                    class="group flex items-center px-2 py-2 text-sm font-medium rounded-md text-gray-700 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
                                >
                                    <i class="pi pi-shield mr-3 text-gray-500"></i>
                                    Admin Panel
                                    <i
                                        [class]="
                                            adminMenuExpanded
                                                ? 'pi pi-chevron-down ml-auto'
                                                : 'pi pi-chevron-right ml-auto'
                                        "
                                    ></i>
                                </div>

                                <div *ngIf="adminMenuExpanded" class="pl-10 mt-1 space-y-1">
                                    <a
                                        routerLink="/admin/dashboard"
                                        routerLinkActive="bg-gray-100 text-gray-900"
                                        class="group flex items-center px-2 py-2 text-sm font-medium rounded-md text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                                    >
                                        Dashboard
                                    </a>
                                    <a
                                        routerLink="/admin/users"
                                        routerLinkActive="bg-gray-100 text-gray-900"
                                        class="group flex items-center px-2 py-2 text-sm font-medium rounded-md text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                                    >
                                        Users
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                </nav>
            </aside>

            <div class="flex flex-col flex-grow overflow-hidden">
                <header class="bg-white shadow-sm z-10 p-4">
                    <div class="flex justify-end items-center">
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

                <main class="flex-grow overflow-auto p-6">
                    <ng-content></ng-content>
                </main>

                <footer class="bg-white border-t border-gray-200 py-4">
                    <div class="max-w-7xl mx-auto px-4">
                        <p class="text-sm text-gray-500 text-center">© 2025 Q&C Application. All rights reserved.</p>
                    </div>
                </footer>
            </div>
        </div>
    `,
})
export class AuthenticatedLayoutComponent {
    readonly #router = inject(Router);
    readonly #store = inject(Store);

    @Input() userEmail = '';
    @Input() isAdmin = false;

    adminMenuExpanded = false;

    toggleAdminMenu() {
        this.adminMenuExpanded = !this.adminMenuExpanded;
    }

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

import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MenuModule } from 'primeng/menu';
import { MenuItem } from 'primeng/api';

@Component({
    selector: 'app-admin-layout',
    standalone: true,
    imports: [CommonModule, RouterModule, ButtonModule, MenuModule],
    template: `
        <div class="min-h-screen bg-gray-100 flex">
            <div class="w-64 bg-gray-800 text-white min-h-screen">
                <div class="p-4 border-b border-gray-700">
                    <h1 class="text-xl font-semibold">Admin Panel</h1>
                </div>
                <nav class="mt-6">
                    <a
                        routerLink="/admin/dashboard"
                        routerLinkActive="bg-gray-700"
                        class="flex items-center px-6 py-3 hover:bg-gray-700 transition-colors"
                    >
                        <i class="pi pi-chart-bar mr-3"></i>
                        <span>Dashboard</span>
                    </a>
                    <a
                        routerLink="/admin/users"
                        routerLinkActive="bg-gray-700"
                        class="flex items-center px-6 py-3 hover:bg-gray-700 transition-colors"
                    >
                        <i class="pi pi-users mr-3"></i>
                        <span>Users</span>
                    </a>
                    <div class="border-t border-gray-700 my-4"></div>
                    <a routerLink="/profile" class="flex items-center px-6 py-3 hover:bg-gray-700 transition-colors">
                        <i class="pi pi-arrow-left mr-3"></i>
                        <span>Back to Profile</span>
                    </a>
                </nav>
            </div>
            
            <div class="flex-1 flex flex-col">
                <header class="bg-white shadow-sm">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
                        <h2 class="text-2xl font-semibold text-gray-900">{{ pageTitle }}</h2>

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

                <main class="flex-1 overflow-auto">
                    <ng-content></ng-content>
                </main>

                <footer class="bg-white border-t border-gray-200 py-4">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <p class="text-sm text-gray-500 text-center">© 2025 Q&C Application Administration</p>
                    </div>
                </footer>
            </div>
        </div>
    `,
})
export class AdminLayoutComponent {
    readonly #authService = inject(AuthService);
    readonly #router = inject(Router);

    @Input() pageTitle = 'Admin Panel';
    @Input() userEmail = '';

    menuItems: MenuItem[] = [
        {
            label: 'Profile',
            icon: 'pi pi-user',
            command: () => this.#router.navigate(['/profile']),
        },
        {
            separator: true,
        },
        {
            label: 'Logout',
            icon: 'pi pi-sign-out',
            command: () => {
                this.#authService.logout().subscribe(() => {
                    this.#router.navigate(['/auth/login']);
                });
            },
        },
    ];
}

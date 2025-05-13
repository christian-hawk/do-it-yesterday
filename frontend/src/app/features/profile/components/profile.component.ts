import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';

import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../../core/services/user.service';
import { UserResponseDto } from '@qc/shared/dto';
import { AuthenticatedLayoutComponent } from '../../../shared/layouts/authenticated-layout.component';

@Component({
    selector: 'app-profile',
    standalone: true,
    imports: [CommonModule, ButtonModule, CardModule, AuthenticatedLayoutComponent],
    template: `
        <app-authenticated-layout [userEmail]="user?.email || ''" [isAdmin]="isAdmin">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div class="bg-white shadow rounded-lg overflow-hidden">
                    <div class="p-6">
                        <h2 class="text-xl font-semibold text-gray-800 mb-6">Profile Information</h2>

                        <dl *ngIf="user" class="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-6">
                            <div>
                                <dt class="text-sm font-medium text-gray-500">Email</dt>
                                <dd class="mt-1 text-gray-900">{{ user.email }}</dd>
                            </div>
                            <div>
                                <dt class="text-sm font-medium text-gray-500">Role</dt>
                                <dd class="mt-1 text-gray-900">{{ user.role }}</dd>
                            </div>
                            <div>
                                <dt class="text-sm font-medium text-gray-500">Status</dt>
                                <dd class="mt-1 text-gray-900">{{ user.status }}</dd>
                            </div>
                            <div>
                                <dt class="text-sm font-medium text-gray-500">Account Created</dt>
                                <dd class="mt-1 text-gray-900">{{ user.createdAt | date: 'medium' }}</dd>
                            </div>
                        </dl>

                        <div *ngIf="!user" class="text-center py-8">
                            <p class="text-gray-500">Loading profile information...</p>
                        </div>
                    </div>
                </div>

                <div class="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div class="bg-white shadow rounded-lg overflow-hidden">
                        <div class="p-6">
                            <h2 class="text-xl font-semibold text-gray-800 mb-6">Security</h2>

                            <div class="space-y-4">
                                <button
                                    pButton
                                    type="button"
                                    label="Change Password"
                                    icon="pi pi-lock"
                                    class="p-button-outlined p-button-secondary"
                                    routerLink="/profile/change-password"
                                ></button>

                                <button
                                    pButton
                                    type="button"
                                    label="Manage MFA Methods"
                                    icon="pi pi-shield"
                                    class="p-button-outlined p-button-secondary"
                                    routerLink="/profile/mfa-methods"
                                ></button>
                            </div>
                        </div>
                    </div>

                    <div class="bg-white shadow rounded-lg overflow-hidden">
                        <div class="p-6">
                            <h2 class="text-xl font-semibold text-gray-800 mb-6">Devices</h2>

                            <div class="space-y-4">
                                <button
                                    pButton
                                    type="button"
                                    label="Manage Devices"
                                    icon="pi pi-desktop"
                                    class="p-button-outlined p-button-secondary"
                                    routerLink="/profile/devices"
                                ></button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </app-authenticated-layout>
    `,
})
export class ProfileComponent implements OnInit {
    readonly #authService = inject(AuthService);
    readonly #userService = inject(UserService);

    user: UserResponseDto | null = null;
    isAdmin = false;

    ngOnInit(): void {
        this.loadUserProfile();
    }

    loadUserProfile(): void {
        this.#userService.getProfile().subscribe({
            next: (userData) => {
                this.user = userData;
                this.isAdmin = userData.role === 'Admin';
            },
            error: () => {
                this.#authService.logout().subscribe();
            },
        });
    }
}

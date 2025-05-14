import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { RouterModule } from '@angular/router';

import { Store } from '@ngrx/store';
import { AuthSelectors } from '@/app/+state/auth';
import { AuthenticatedLayoutComponent } from '@/app/shared/layouts/authenticated-layout.component';

@Component({
    selector: 'app-profile',
    standalone: true,
    imports: [CommonModule, ButtonModule, CardModule, AuthenticatedLayoutComponent, RouterModule],
    template: `
        <app-authenticated-layout [userEmail]="(user$ | async)?.email || ''" [isAdmin]="!!(isAdmin$ | async)">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div class="bg-white shadow rounded-lg overflow-hidden">
                    <div class="p-6">
                        <h2 class="text-xl font-semibold text-gray-800 mb-6">Profile Information</h2>

                        <dl *ngIf="user$ | async as user" class="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-6">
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
                        </dl>

                        <div *ngIf="(isLoading$ | async) && !(user$ | async)" class="text-center py-8">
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
export class ProfileComponent {
    readonly #store = inject(Store);

    user$ = this.#store.select(AuthSelectors.selectUser);
    isAdmin$ = this.#store.select(AuthSelectors.selectIsAdmin);
    isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);
}

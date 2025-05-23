import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { RouterModule } from '@angular/router';

import { Store } from '@ngrx/store';
import { AuthSelectors } from '@/app/+state/auth';

@Component({
    selector: 'qc-profile',
    standalone: true,
    imports: [CommonModule, ButtonModule, CardModule, RouterModule],
    template: `
        <div class="flex justify-between items-center mb-6">
            <h2 class="text-2xl font-bold text-gray-900">Profile</h2>
        </div>
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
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
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6">
                    <h2 class="text-xl font-semibold text-gray-800 mb-6">Security</h2>

                    <div class="flex space-x-2">
                        <p-button
                            type="button"
                            label="Change Password"
                            icon="pi pi-lock"
                            routerLink="/settings/change-password"
                        />
                        <p-button
                            type="button"
                            label="Manage MFA Methods"
                            icon="pi pi-shield"
                            routerLink="/settings/mfa-methods"
                        />
                    </div>
                </div>
            </div>

            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6">
                    <h2 class="text-xl font-semibold text-gray-800 mb-6">Devices</h2>

                    <div class="flex space-x-4">
                        <p-button
                            type="button"
                            label="Manage Devices"
                            icon="pi pi-desktop"
                            routerLink="/settings/devices"
                        />
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class ProfileComponent {
    readonly #store = inject(Store);

    user$ = this.#store.select(AuthSelectors.selectUser);
    isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);
}

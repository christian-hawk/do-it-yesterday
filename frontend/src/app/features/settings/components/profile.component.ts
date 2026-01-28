import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { RouterModule } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';

import { Store } from '@ngrx/store';
import { AuthActions, AuthSelectors } from '@/app/+state/auth';
import { UserService } from '@/app/core/services';

@Component({
    selector: 'qc-profile',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, CardModule, RouterModule, InputTextModule, ToastModule],
    providers: [MessageService],
    template: `
        <p-toast position="bottom-right"></p-toast>
        <div class="flex justify-between items-center mb-6">
            <h2 class="text-2xl font-bold text-gray-900">Profile</h2>
        </div>
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-xl font-semibold text-gray-800">Profile Information</h2>
                    <p-button
                        *ngIf="!isEditing()"
                        type="button"
                        label="Edit"
                        icon="pi pi-pencil"
                        severity="secondary"
                        size="small"
                        (click)="startEditing()"
                    />
                </div>

                <!-- View Mode -->
                <dl *ngIf="(user$ | async) as user" class="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-6" [class.hidden]="isEditing()">
                    <div>
                        <dt class="font-medium text-gray-500">First Name</dt>
                        <dd class="mt-1 text-gray-900">{{ user.firstName || 'Not set' }}</dd>
                    </div>
                    <div>
                        <dt class="font-medium text-gray-500">Last Name</dt>
                        <dd class="mt-1 text-gray-900">{{ user.lastName || 'Not set' }}</dd>
                    </div>
                    <div>
                        <dt class="font-medium text-gray-500">Email</dt>
                        <dd class="mt-1 text-gray-900">{{ user.email }}</dd>
                    </div>
                    <div>
                        <dt class="font-medium text-gray-500">Role</dt>
                        <dd class="mt-1 text-gray-900">{{ user.role }}</dd>
                    </div>
                    <div>
                        <dt class="font-medium text-gray-500">Status</dt>
                        <dd class="mt-1 text-gray-900">{{ user.status }}</dd>
                    </div>
                </dl>

                <!-- Edit Mode -->
                <div *ngIf="isEditing()" class="space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label for="firstName" class="block text-sm font-medium text-gray-700 mb-2">First Name</label>
                            <input
                                id="firstName"
                                type="text"
                                pInputText
                                [(ngModel)]="editFirstName"
                                class="w-full"
                                placeholder="Enter first name"
                            />
                        </div>
                        <div>
                            <label for="lastName" class="block text-sm font-medium text-gray-700 mb-2">Last Name</label>
                            <input
                                id="lastName"
                                type="text"
                                pInputText
                                [(ngModel)]="editLastName"
                                class="w-full"
                                placeholder="Enter last name"
                            />
                        </div>
                    </div>
                    <div class="flex gap-2 pt-4">
                        <p-button
                            type="button"
                            label="Save"
                            icon="pi pi-check"
                            (click)="saveProfile()"
                            [loading]="isSaving()"
                        />
                        <p-button
                            type="button"
                            label="Cancel"
                            icon="pi pi-times"
                            severity="secondary"
                            (click)="cancelEditing()"
                            [disabled]="isSaving()"
                        />
                    </div>
                </div>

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
    readonly #userService = inject(UserService);
    readonly #messageService = inject(MessageService);

    user$ = this.#store.select(AuthSelectors.selectUser);
    isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);

    isEditing = signal(false);
    isSaving = signal(false);
    editFirstName = '';
    editLastName = '';

    startEditing(): void {
        this.user$.subscribe((user) => {
            if (user) {
                this.editFirstName = user.firstName || '';
                this.editLastName = user.lastName || '';
                this.isEditing.set(true);
            }
        }).unsubscribe();
    }

    cancelEditing(): void {
        this.isEditing.set(false);
        this.editFirstName = '';
        this.editLastName = '';
    }

    saveProfile(): void {
        this.isSaving.set(true);
        this.#userService.updateProfile({
            firstName: this.editFirstName || undefined,
            lastName: this.editLastName || undefined,
        }).subscribe({
            next: () => {
                this.isSaving.set(false);
                this.isEditing.set(false);
                this.#messageService.add({
                    severity: 'success',
                    summary: 'Profile Updated',
                    detail: 'Your profile has been updated successfully.',
                });
                // Reload user profile to update the store
                this.#store.dispatch(AuthActions.loadUserProfile());
            },
            error: () => {
                this.isSaving.set(false);
                this.#messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to update profile. Please try again.',
                });
            },
        });
    }
}

import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TagModule } from 'primeng/tag';

import { DeviceService } from '../../../core/services/device.service';
import { DeviceResponseDto } from '@qc/shared/dto';
import { AuthenticatedLayoutComponent } from '../../../shared/layouts/authenticated-layout.component';
import { UserService } from '../../../core/services/user.service';

@Component({
    selector: 'app-devices',
    standalone: true,
    imports: [
        CommonModule,
        ButtonModule,
        CardModule,
        TableModule,
        ToastModule,
        ConfirmDialogModule,
        TagModule,
        AuthenticatedLayoutComponent,
    ],
    providers: [ConfirmationService, MessageService],
    template: `
        <app-authenticated-layout [userEmail]="userEmail" [isAdmin]="isAdmin">
            <p-toast></p-toast>
            <p-confirmDialog header="Confirmation" icon="pi pi-exclamation-triangle"></p-confirmDialog>

            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div class="flex justify-between items-center mb-6">
                    <h1 class="text-2xl font-bold text-gray-900">Device Management</h1>
                    <button
                        pButton
                        type="button"
                        label="Back to Profile"
                        icon="pi pi-arrow-left"
                        class="p-button-outlined"
                        routerLink="/profile"
                    ></button>
                </div>

                <div class="bg-white shadow rounded-lg overflow-hidden">
                    <div class="p-6">
                        <p class="text-gray-700 mb-6">
                            These are the devices that have been used to access your account. You can remove any devices
                            you don't recognize.
                        </p>

                        <p-table [value]="devices" [loading]="loading" styleClass="p-datatable-sm" [rowHover]="true">
                            <ng-template pTemplate="header">
                                <tr>
                                    <th>Device Name</th>
                                    <th>IP Address</th>
                                    <th>Status</th>
                                    <th>Last Login</th>
                                    <th>First Seen</th>
                                    <th>Actions</th>
                                </tr>
                            </ng-template>
                            <ng-template pTemplate="body" let-device>
                                <tr>
                                    <td>{{ device.name }}</td>
                                    <td>{{ device.ipAddress }}</td>
                                    <td>
                                        <p-tag
                                            [value]="device.status"
                                            [severity]="getStatusSeverity(device.status)"
                                        ></p-tag>
                                    </td>
                                    <td>{{ device.lastLoginAt | date: 'medium' }}</td>
                                    <td>{{ device.createdAt | date: 'medium' }}</td>
                                    <td>
                                        <button
                                            pButton
                                            type="button"
                                            icon="pi pi-trash"
                                            class="p-button-text p-button-danger p-button-sm"
                                            title="Remove Device"
                                            (click)="confirmRemoveDevice(device)"
                                        ></button>
                                    </td>
                                </tr>
                            </ng-template>
                            <ng-template pTemplate="emptymessage">
                                <tr>
                                    <td colspan="6" class="text-center p-6">
                                        <div *ngIf="loading">Loading devices...</div>
                                        <div *ngIf="!loading && devices.length === 0">No devices found</div>
                                    </td>
                                </tr>
                            </ng-template>
                        </p-table>
                    </div>
                </div>

                <div class="mt-8 bg-white shadow rounded-lg overflow-hidden">
                    <div class="p-6">
                        <h2 class="text-xl font-semibold text-gray-800 mb-4">About Device Security</h2>

                        <div class="text-gray-700 space-y-4">
                            <p>Managing your trusted devices is an important part of keeping your account secure.</p>
                            <p>
                                If you notice a device you don't recognize, remove it immediately and consider changing
                                your password and reviewing your security settings.
                            </p>
                            <p>
                                When logging in from a new device or location, you'll be prompted to verify that it's
                                really you.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </app-authenticated-layout>
    `,
})
export class DevicesComponent implements OnInit {
    readonly #deviceService = inject(DeviceService);
    readonly #userService = inject(UserService);
    readonly #confirmationService = inject(ConfirmationService);
    readonly #messageService = inject(MessageService);

    devices: DeviceResponseDto[] = [];
    loading = true;
    userEmail = '';
    isAdmin = false;

    ngOnInit(): void {
        this.loadUserProfile();
        this.loadDevices();
    }

    loadUserProfile(): void {
        this.#userService.getProfile().subscribe({
            next: (userData) => {
                this.userEmail = userData.email;
                this.isAdmin = userData.role === 'Admin';
            },
        });
    }

    loadDevices(): void {
        this.loading = true;

        this.#deviceService.getUserDevices().subscribe({
            next: (devices) => {
                this.devices = devices;
                this.loading = false;
            },
            error: () => {
                this.loading = false;
                this.#messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load devices',
                });
            },
        });
    }

    confirmRemoveDevice(device: DeviceResponseDto): void {
        this.#confirmationService.confirm({
            message: `Are you sure you want to remove the device "${device.name}"?`,
            accept: () => {
                this.removeDevice(device);
            },
        });
    }

    removeDevice(device: DeviceResponseDto): void {
        this.#deviceService.removeDevice(device.id).subscribe({
            next: () => {
                this.devices = this.devices.filter((d) => d.id !== device.id);
                this.#messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'Device removed successfully',
                });
            },
            error: () => {
                this.#messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to remove device',
                });
            },
        });
    }

    getStatusSeverity(status: string): string {
        switch (status) {
            case 'Trusted':
                return 'success';
            case 'Pending':
                return 'warning';
            case 'Rejected':
                return 'danger';
            default:
                return 'info';
        }
    }
}

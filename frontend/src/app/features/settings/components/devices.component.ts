import { DeviceService } from '@/app/core/services';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { DeviceResponseDto } from '@qc/shared/dto';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';

@Component({
    selector: 'qc-devices',
    standalone: true,
    imports: [CommonModule, ButtonModule, CardModule, TableModule, ToastModule, ConfirmDialogModule, TagModule],
    providers: [ConfirmationService, MessageService],
    template: `
        <p-toast position="bottom-right"></p-toast>
        <p-confirmDialog header="Confirmation" icon="pi pi-exclamation-triangle"></p-confirmDialog>

        <div class="flex justify-between items-center mb-6">
            <h2 class="text-2xl font-bold text-gray-900">Device Management</h2>
        </div>

        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6">
                <p class="opacity-50 mb-5">
                    These are the devices that have been used to access your account. You can remove any devices you
                    don't recognize.
                </p>

                <p-table [value]="devices" [loading]="loading" styleClass="p-datatable-sm">
                    <ng-template pTemplate="header">
                        <tr>
                            <th>Device Name</th>
                            <th>IP Address</th>
                            <th>Status</th>
                            <th>Last Login</th>
                            <th>First Seen</th>
                            <th></th>
                        </tr>
                    </ng-template>
                    <ng-template pTemplate="body" let-device>
                        <tr>
                            <td>{{ device.userAgent.parsedUserAgent }}</td>
                            <td>{{ device.ipAddress }}</td>
                            <td>
                                <p-tag [value]="device.status" [severity]="getStatusSeverity(device.status)"></p-tag>
                            </td>
                            <td>{{ device.lastLoginAt | date: 'medium' }}</td>
                            <td>{{ device.createdAt | date: 'medium' }}</td>
                            <td>
                                <p-button
                                    type="button"
                                    icon="pi pi-trash"
                                    title="Remove Device"
                                    variant="text"
                                    severity="secondary"
                                    size="small"
                                    (click)="confirmRemoveDevice(device)"
                                />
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

        <div class="mt-8 border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6">
                <h2 class="text-xl font-bold text-gray-800 mb-4">About Device Security</h2>

                <div class="space-y-4">
                    <p>Managing your trusted devices is an important part of keeping your account secure.</p>
                    <p>
                        If you notice a device you don't recognize, remove it immediately and consider changing your
                        password and reviewing your security settings.
                    </p>
                    <p>
                        When logging in from a new device or location, you'll be prompted to verify that it's really
                        you.
                    </p>
                </div>
            </div>
        </div>
    `,
})
export class DevicesComponent implements OnInit {
    readonly #deviceService = inject(DeviceService);
    readonly #confirmationService = inject(ConfirmationService);
    readonly #messageService = inject(MessageService);

    devices: DeviceResponseDto[] = [];
    public loading = false;

    ngOnInit(): void {
        this.loadDevices();
    }

    loadDevices(): void {
        this.loading = true;

        this.#deviceService.getUserDevices().subscribe({
            next: ({ data }) => {
                this.devices = data;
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
            message: `Are you sure you want to remove the device "${device.userAgent.parsedUserAgent}"?`,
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

import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Store } from '@ngrx/store';
import { AuthSelectors } from '@/app/+state/auth';
import { AuthenticatedLayoutComponent } from '@/app/shared/layouts/authenticated-layout.component';
import { MfaService } from '@/app/core/services/mfa-service';
import { finalize } from 'rxjs/operators';

interface MfaDevice {
    id: string;
    type: string;
    name: string;
    createdAt: string;
    lastUsed: string | null;
}

@Component({
    selector: 'app-mfa-methods',
    standalone: true,
    imports: [
        CommonModule,
        ButtonModule,
        CardModule,
        TableModule,
        ConfirmDialogModule,
        ToastModule,
        AuthenticatedLayoutComponent
    ],
    providers: [ConfirmationService, MessageService],
    template: `
        <app-authenticated-layout [userEmail]="(user$ | async)?.email || ''" [isAdmin]="!!(isAdmin$ | async)">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div class="bg-white shadow rounded-lg overflow-hidden">
                    <div class="p-6">
                        <div class="flex justify-between items-center mb-6">
                            <h2 class="text-xl font-semibold text-gray-800">MFA Methods</h2>
                            <button 
                                pButton 
                                type="button" 
                                label="Add New Device" 
                                icon="pi pi-plus" 
                                class="p-button-primary"
                                (click)="addNewDevice()"
                            ></button>
                        </div>

                        <p-table 
                            [value]="mfaDevices" 
                            [paginator]="true" 
                            [rows]="5" 
                            [showCurrentPageReport]="true"
                            styleClass="p-datatable-sm"
                            [rowHover]="true"
                            responsiveLayout="scroll"
                            [loading]="loading"
                            emptyMessage="No MFA methods found"
                        >
                            <ng-template pTemplate="header">
                                <tr>
                                    <th>Type</th>
                                    <th>Name</th>
                                    <th>Added</th>
                                    <th>Last Used</th>
                                    <th>Actions</th>
                                </tr>
                            </ng-template>
                            <ng-template pTemplate="body" let-device>
                                <tr>
                                    <td>
                                        <span class="inline-flex items-center">
                                            <i class="pi pi-shield mr-2"></i>
                                            {{ device.type }}
                                        </span>
                                    </td>
                                    <td>{{ device.name }}</td>
                                    <td>{{ device.createdAt | date:'medium' }}</td>
                                    <td>{{ device.lastUsed ? (device.lastUsed | date:'medium') : 'Never' }}</td>
                                    <td>
                                        <button 
                                            pButton 
                                            type="button" 
                                            icon="pi pi-pencil" 
                                            class="p-button-text p-button-sm mr-2"
                                            (click)="editDevice(device)"
                                        ></button>
                                        <button 
                                            pButton 
                                            type="button" 
                                            icon="pi pi-trash" 
                                            class="p-button-text p-button-danger p-button-sm"
                                            (click)="confirmDelete(device)"
                                        ></button>
                                    </td>
                                </tr>
                            </ng-template>
                        </p-table>
                    </div>
                </div>
            </div>
        </app-authenticated-layout>

        <p-confirmDialog header="Confirmation" icon="pi pi-exclamation-triangle"></p-confirmDialog>
        <p-toast></p-toast>
    `,
})
export class MfaMethodsComponent implements OnInit {
    readonly #store = inject(Store);
    #confirmationService = inject(ConfirmationService);
    #messageService = inject(MessageService);
    #mfaService = inject(MfaService);

    user$ = this.#store.select(AuthSelectors.selectUser);
    isAdmin$ = this.#store.select(AuthSelectors.selectIsAdmin);
    
    mfaDevices: MfaDevice[] = [];
    loading = true;

    ngOnInit(): void {
        this.loadMfaDevices();
    }

    loadMfaDevices(): void {
        this.loading = true;
        this.#mfaService.getMfaMethods()
            .pipe(finalize(() => this.loading = false))
            .subscribe({
                next: (devices) => {
                    this.mfaDevices = devices as MfaDevice[];
                },
                error: (error) => {
                    this.#messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to load MFA devices'
                    });
                    console.error('Error loading MFA devices:', error);
                }
            });
    }

    addNewDevice(): void {
        this.#messageService.add({
            severity: 'info',
            summary: 'Not Implemented',
            detail: 'Add new MFA device feature is not implemented yet'
        });
    }

    editDevice(device: MfaDevice): void {
        this.#messageService.add({
            severity: 'info',
            summary: 'Not Implemented',
            detail: `Edit device ${device.name} feature is not implemented yet`
        });
    }

    confirmDelete(device: MfaDevice): void {
        this.#confirmationService.confirm({
            message: `Are you sure you want to remove "${device.name}"?`,
            accept: () => {
                this.deleteDevice(device);
            }
        });
    }

    deleteDevice(device: MfaDevice): void {
        this.loading = true;
        setTimeout(() => {
            this.mfaDevices = this.mfaDevices.filter(d => d.id !== device.id);
            this.loading = false;
            this.#messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: `${device.name} has been removed`
            });
        }, 500);
    }
} 
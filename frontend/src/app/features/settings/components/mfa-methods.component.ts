import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { MfaMethodResponseDto } from '@qc/shared/dto';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { Dialog } from '@angular/cdk/dialog';
import { finalize } from 'rxjs/operators';
import { MfaMethodsListComponent } from './mfa-methods-list.component';
import { AddMfaMethodComponent } from './add-mfa-method.component';
import { DeleteMfaMethodComponent } from './delete-mfa-method.component';
import { MfaService } from '@/app/core/services';
import { SetDefaultMfaMethodComponent } from './set-default-mfa-method.component';

@Component({
    selector: 'qc-mfa-methods',
    standalone: true,
    imports: [CommonModule, ButtonModule, CardModule, ConfirmDialogModule, ToastModule, MfaMethodsListComponent],
    providers: [ConfirmationService, MessageService],
    template: `
        <div class="flex justify-between items-center mb-6">
            <h2 class="text-2xl font-bold text-gray-900">MFA Methods</h2>
        </div>
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6">
                <div class="flex justify-between items-center mb-6">
                    <p-button
                        type="button"
                        label="Add New Method"
                        icon="pi pi-plus"
                        class="p-button-primary"
                        (click)="openAddMfaDialog()"
                    />
                </div>
                <qc-mfa-methods-list
                    [methods]="mfaMethods"
                    [loading]="loading"
                    (setAsDefault)="setAsDefault($event)"
                    (deleteDevice)="confirmDelete($event)"
                />
            </div>
        </div>

        <p-confirmDialog header="Confirmation" icon="pi pi-exclamation-triangle"></p-confirmDialog>
        <p-toast position="bottom-right"></p-toast>
    `,
})
export class MfaMethodsComponent implements OnInit {
    readonly #messageService = inject(MessageService);
    readonly #mfaService = inject(MfaService);
    readonly #dialog = inject(Dialog);

    mfaMethods: MfaMethodResponseDto[] = [];
    loading = true;

    ngOnInit(): void {
        this.loadMfaDevices();
    }

    loadMfaDevices(): void {
        this.loading = true;
        this.#mfaService
            .getMfaMethods()
            .pipe(finalize(() => (this.loading = false)))
            .subscribe({
                next: (mfaMethods) => {
                    this.mfaMethods = mfaMethods as MfaMethodResponseDto[];
                },
                error: (error) => {
                    this.#messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to load MFA devices',
                    });
                    console.error('Error loading MFA devices:', error);
                },
            });
    }

    openAddMfaDialog(): void {
        const dialogRef = this.#dialog.open(AddMfaMethodComponent);
        const componentInstance = dialogRef.componentInstance! as AddMfaMethodComponent;
        componentInstance.mfaMethodAdded.subscribe(() => {
            this.loadMfaDevices();
        });
    }

    setAsDefault(mfaMethod: MfaMethodResponseDto): void {
        const dialogRef = this.#dialog.open(SetDefaultMfaMethodComponent, {
            data: {
                methodToSetDefault: mfaMethod,
            },
        });

        dialogRef.closed.subscribe((success) => {
            if (success) {
                this.loadMfaDevices();
                this.#messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'Default MFA method has been set successfully',
                });
            }
        });
    }

    confirmDelete(mfaMethod: MfaMethodResponseDto): void {
        const dialogRef = this.#dialog.open(DeleteMfaMethodComponent, {
            data: {
                methodToDelete: mfaMethod,
                availableMethods: this.mfaMethods,
            },
        });

        dialogRef.closed.subscribe((success) => {
            if (success) {
                this.loadMfaDevices();
                this.#messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'Method was deleted successfully.',
                });
            }
        });
    }
}

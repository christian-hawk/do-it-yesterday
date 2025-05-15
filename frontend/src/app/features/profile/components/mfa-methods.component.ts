import { MfaService } from '@/app/core/services/mfa-service';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { MfaMethodResponseDto, MfaSetupRequestDto, MfaSetupResponseDto, MfaVerifyRequestDto } from '@qc/shared/dto';
import { MfaType } from '@qc/shared/enums';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { finalize } from 'rxjs/operators';
import { MfaMethodsListComponent } from './mfa-methods-list.component';
import { AddMfaMethodComponent } from './add-mfa-method.component';
import { DeleteMfaMethodComponent } from './delete-mfa-method.component';
import { MfaVerificationService } from '../services/mfa-verification.service';

@Component({
    selector: 'app-mfa-methods',
    standalone: true,
    imports: [
        CommonModule,
        ButtonModule,
        CardModule,
        ConfirmDialogModule,
        ToastModule,
        MfaMethodsListComponent,
        AddMfaMethodComponent,
        DeleteMfaMethodComponent,
    ],
    providers: [ConfirmationService, MessageService],
    template: `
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
                            (click)="addDeviceDialogVisible = true"
                        ></button>
                    </div>

                    <app-mfa-methods-list
                        [methods]="mfaMethods"
                        [loading]="loading"
                        (editDevice)="editDevice($event)"
                        (deleteDevice)="confirmDelete($event)"
                    ></app-mfa-methods-list>
                </div>
            </div>
        </div>

        <!-- Add MFA Method Dialog -->
        <app-add-mfa-method
            [(visible)]="addDeviceDialogVisible"
            [isLoading]="isLoading"
            [setupResponse]="setupResponse"
            [error]="error"
            (methodSelected)="selectMethod($event)"
            (smsSetup)="setupSms($event)"
            (verifyCode)="verifyOtp($event)"
            (reset)="resetAddState()"
        ></app-add-mfa-method>

        <!-- Delete MFA Method Dialog -->
        <app-delete-mfa-method
            [(visible)]="deleteDialogVisible"
            [methodToDelete]="methodToDelete"
            [availableMethods]="mfaMethods"
            [isLoading]="isLoading"
            [error]="error"
            (requestVerificationCode)="requestVerificationCode($event)"
            (confirmDelete)="confirmDeleteWithCode($event)"
        ></app-delete-mfa-method>

        <p-confirmDialog header="Confirmation" icon="pi pi-exclamation-triangle"></p-confirmDialog>
        <p-toast></p-toast>
    `,
})
export class MfaMethodsComponent implements OnInit {
    #confirmationService = inject(ConfirmationService);
    #messageService = inject(MessageService);
    #mfaService = inject(MfaService);
    #verificationService = inject(MfaVerificationService);

    mfaMethods: MfaMethodResponseDto[] = [];
    loading = true;
    addDeviceDialogVisible = false;
    deleteDialogVisible = false;
    isLoading = false;
    setupResponse: MfaSetupResponseDto | null = null;
    error = '';
    methodToDelete: MfaMethodResponseDto | null = null;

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

    selectMethod(method: string): void {
        if (method === 'TOTP') {
            this.setupTotp();
        }
    }

    setupTotp(): void {
        this.isLoading = true;
        this.error = '';

        const request: MfaSetupRequestDto = {
            type: MfaType.TOTP,
        };

        this.#mfaService
            .setupMfaMethod(request)
            .pipe(finalize(() => (this.isLoading = false)))
            .subscribe({
                next: (response) => {
                    this.setupResponse = response;
                },
                error: (error) => {
                    if (error.status === 409) {
                        this.error = 'You have reached the maximum number of allowed MFA methods.';
                    } else {
                        this.error = 'Failed to setup TOTP authentication. Please try again.';
                    }
                    console.error('Error setting up TOTP:', error);
                },
            });
    }

    setupSms(phoneNumber: string): void {
        this.isLoading = true;
        this.error = '';

        const request: MfaSetupRequestDto = {
            type: MfaType.SMS,
            identifier: phoneNumber,
        };

        this.#mfaService
            .setupMfaMethod(request)
            .pipe(finalize(() => (this.isLoading = false)))
            .subscribe({
                next: (response) => {
                    this.setupResponse = response;
                },
                error: (error) => {
                    if (error.status === 409) {
                        this.error = 'You have reached the maximum number of allowed MFA methods.';
                    } else {
                        this.error =
                            'Failed to setup SMS authentication. Please check your phone number and try again.';
                    }
                    console.error('Error setting up SMS:', error);
                },
            });
    }

    verifyOtp(data: {setupId: string, code: string}): void {
        this.isLoading = true;
        this.error = '';

        const request: MfaVerifyRequestDto = {
            code: data.code,
        };

        this.#mfaService
            .verifyOtp(data.setupId, request)
            .pipe(finalize(() => (this.isLoading = false)))
            .subscribe({
                next: () => {
                    this.#messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'MFA method has been verified and activated successfully',
                    });
                    this.addDeviceDialogVisible = false;
                    this.loadMfaDevices();
                },
                error: (error) => {
                    this.error = 'Failed to verify the code. Please try again.';
                    console.error('Error verifying code:', error);
                },
            });
    }

    resetAddState(): void {
        this.error = '';
        this.setupResponse = null;
    }

    editDevice(mfaMethod: MfaMethodResponseDto): void {
        this.#messageService.add({
            severity: 'info',
            summary: 'Not Implemented',
            detail: `Edit device ${mfaMethod.type} feature is not implemented yet`,
        });
    }

    confirmDelete(mfaMethod: MfaMethodResponseDto): void {
        this.methodToDelete = mfaMethod;
        this.error = '';
        this.deleteDialogVisible = true;
    }

    requestVerificationCode(methodId: string): void {
        this.isLoading = true;
        this.error = '';

        this.#verificationService
            .requestOtp(methodId)
            .pipe(finalize(() => (this.isLoading = false)))
            .subscribe({
                next: () => {
                    this.#messageService.add({
                        severity: 'info',
                        summary: 'Code Sent',
                        detail: 'Verification code has been sent to your device',
                    });
                },
                error: (error: any) => {
                    this.error = 'Failed to send verification code. Please try again.';
                    console.error('Error sending verification code:', error);
                },
            });
    }

    confirmDeleteWithCode(data: {methodId: string, code: string, verificationMethodId: string}): void {
        this.isLoading = true;
        this.error = '';

        this.#verificationService
            .deleteMfaMethod(data.methodId, { code: data.code, mfaMethodId: data.verificationMethodId })
            .pipe(finalize(() => (this.isLoading = false)))
            .subscribe({
                next: () => {
                    this.#messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'MFA method has been deleted successfully',
                    });
                    this.deleteDialogVisible = false;
                    this.loadMfaDevices();
                },
                error: (error: any) => {
                    this.error = 'Failed to delete MFA method. Please check the code and try again.';
                    console.error('Error deleting MFA method:', error);
                },
            });
    }
}

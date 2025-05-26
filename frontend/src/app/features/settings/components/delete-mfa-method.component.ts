import { DialogBaseComponent } from '@/app/core/components';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { OtpVerificationComponent } from '@/app/shared/components';
import { MfaMethodResponseDto } from '@qc/shared/dto';
import { MfaType } from '@qc/shared/enums';
import { MfaService } from '@/app/core/services';
import { MessageService } from 'primeng/api';
import { Message } from 'primeng/message';
import { finalize } from 'rxjs/operators';

interface DeleteMfaDialogData {
    methodToDelete: MfaMethodResponseDto;
    availableMethods: MfaMethodResponseDto[];
}

@Component({
    selector: 'qc-delete-mfa-method',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, ButtonModule, OtpVerificationComponent, Message],
    template: `
        <div class="dialog bg-white rounded-lg shadow-xl max-w-xl min-w-lg w-full">
            <div class="flex justify-between items-center p-6 border-b border-gray-200">
                <h2 class="text-xl font-bold">Verify Deletion</h2>
                <button
                    type="button"
                    class="flex items-center opacity-30 hover:opacity-50 cursor-pointer"
                    (click)="close()"
                >
                    <i class="pi pi-times"></i>
                </button>
            </div>

            <div class="p-10">
                <p-message
                    *ngIf="error"
                    severity="error"
                    size="large"
                    icon="pi pi-exclamation-circle"
                    [text]="error"
                    styleClass="w-full mb-10 w-full place-items-center"
                />
                <div *ngIf="!verificationStep">
                    <p class="mb-10 opacity-50 text-center">
                        To delete this MFA method, please verify your identity using an MFA method.
                    </p>

                    <div class="flex flex-col gap-2">
                        <p-button
                            *ngFor="let method of data.availableMethods"
                            type="button"
                            [label]="method.type + (method.type === MfaType.SMS ? ' ' + method.identifier : '')"
                            [icon]="method.type === MfaType.TOTP ? 'pi pi-key' : 'pi pi-mobile'"
                            styleClass="w-full"
                            (click)="selectVerificationMethod(method)"
                            size="large"
                        />
                    </div>
                </div>

                <div *ngIf="verificationStep">
                    <p class="mb-10 opacity-50 text-center">
                        A verification code has been sent to your device.<br />Please enter it below to confirm
                        deletion.
                    </p>

                    <qc-otp-verification
                        [otpForm]="otpForm"
                        [otpFormSubmitted]="otpFormSubmitted"
                        [isLoading]="isLoading"
                        (onVerify)="onConfirmDelete()"
                        [phoneNumber]="
                            selectedVerificationMethod?.type === MfaType.SMS
                                ? selectedVerificationMethod?.identifier || ''
                                : ''
                        "
                    />

                    <div class="text-center mt-5">
                        <a (click)="verificationStep = false" class="cursor-pointer hover:underline text-sm">
                            Use other method
                        </a>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class DeleteMfaMethodComponent extends DialogBaseComponent implements OnInit {
    readonly #formBuilder = inject(FormBuilder);
    readonly #mfaService = inject(MfaService);
    readonly #messageService = inject(MessageService);

    data: DeleteMfaDialogData;
    isLoading = false;
    error = '';

    verificationStep = false;
    selectedVerificationMethod: MfaMethodResponseDto | null = null;
    otpForm: FormGroup;
    otpFormSubmitted = false;

    constructor() {
        super();
        this.data = this.dialogRef.config.data;
        this.otpForm = this.#formBuilder.group({
            code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
        });
    }

    ngOnInit(): void {
        this.reset();
    }

    reset(): void {
        this.verificationStep = false;
        this.selectedVerificationMethod = null;
        this.otpForm.reset();
        this.otpFormSubmitted = false;
    }

    selectVerificationMethod(method: MfaMethodResponseDto): void {
        this.selectedVerificationMethod = method;
        if (method.type === MfaType.TOTP) {
            this.verificationStep = true;
            return;
        }

        this.requestVerificationCode(method.id);
    }

    requestVerificationCode(methodId: string): void {
        this.isLoading = true;
        this.error = '';

        this.#mfaService
            .requestOtp(methodId)
            .pipe(finalize(() => (this.isLoading = false)))
            .subscribe({
                next: () => {
                    this.#messageService.add({
                        severity: 'info',
                        summary: 'Code Sent',
                        detail: 'Verification code has been sent to your device',
                    });
                    this.verificationStep = true;
                },
                error: (error: any) => {
                    this.error = error.error.message || 'Failed to send verification code. Please try again.';
                    console.error('Error sending verification code:', error);
                },
            });
    }

    onConfirmDelete(): void {
        this.otpFormSubmitted = true;

        if (this.otpForm.invalid || !this.data.methodToDelete || !this.selectedVerificationMethod) {
            return;
        }

        const code = this.otpForm.get('code')?.value;

        this.confirmDeleteWithCode({
            methodId: this.data.methodToDelete.id,
            code,
            verificationMethodId: this.selectedVerificationMethod.id,
        });
    }

    confirmDeleteWithCode(data: { methodId: string; code: string; verificationMethodId: string }): void {
        this.isLoading = true;
        this.error = '';

        this.#mfaService
            .deleteMfaMethod(data.methodId, { code: data.code, mfaMethodId: data.verificationMethodId })
            .pipe(finalize(() => (this.isLoading = false)))
            .subscribe({
                next: () => {
                    this.#messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'MFA method has been deleted successfully',
                    });
                    this.dialogRef.close(true);
                },
                error: (error: any) => {
                    this.error = 'Failed to delete MFA method. Please check the code and try again.';
                    console.error('Error deleting MFA method:', error);
                },
            });
    }

    protected readonly MfaType = MfaType;
}

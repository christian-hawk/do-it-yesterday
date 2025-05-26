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

interface SetDefaultMfaDialogData {
    methodToSetDefault: MfaMethodResponseDto;
}

@Component({
    selector: 'qc-set-default-mfa-method',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, ButtonModule, OtpVerificationComponent, Message],
    template: `
        <div class="dialog bg-white rounded-lg shadow-xl max-w-xl min-w-lg w-full">
            <div class="flex justify-between items-center p-6 border-b border-gray-200">
                <h2 class="text-xl font-bold">Verify Default Method Change</h2>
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

                <div>
                    <p class="mb-10 opacity-50 text-center">
                        To set this as your default MFA method, please verify using the same method.
                    </p>

                    <qc-otp-verification
                        [otpForm]="otpForm"
                        [otpFormSubmitted]="otpFormSubmitted"
                        [isLoading]="isLoading"
                        (onVerify)="onConfirmSetDefault()"
                        [phoneNumber]="
                            data.methodToSetDefault.type === MfaType.SMS ? data.methodToSetDefault.identifier || '' : ''
                        "
                    />
                </div>
            </div>
        </div>
    `,
})
export class SetDefaultMfaMethodComponent extends DialogBaseComponent implements OnInit {
    readonly #formBuilder = inject(FormBuilder);
    readonly #mfaService = inject(MfaService);
    readonly #messageService = inject(MessageService);

    data: SetDefaultMfaDialogData;
    isLoading = false;
    error = '';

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
        if (this.data.methodToSetDefault.type === MfaType.SMS) {
            this.requestVerificationCode(this.data.methodToSetDefault.id);
        }
    }

    requestVerificationCode(methodId: string): void {
        this.isLoading = true;
        this.error = '';

        this.#mfaService
            .requestOtp(methodId)
            .pipe(finalize(() => (this.isLoading = false)))
            .subscribe({
                error: (error: any) => {
                    this.error = error.error.message || 'Failed to send verification code. Please try again.';
                    console.error('Error sending verification code:', error);
                },
            });
    }

    onConfirmSetDefault(): void {
        this.otpFormSubmitted = true;

        if (this.otpForm.invalid || !this.data.methodToSetDefault) {
            return;
        }

        const code = this.otpForm.get('code')?.value;

        this.confirmSetDefaultWithCode({
            methodId: this.data.methodToSetDefault.id,
            code,
        });
    }

    confirmSetDefaultWithCode(data: { methodId: string; code: string }): void {
        this.isLoading = true;
        this.error = '';

        const payload = {
            code: data.code,
        };

        this.#mfaService
            .setDefault(data.methodId, payload)
            .pipe(finalize(() => (this.isLoading = false)))
            .subscribe({
                next: () => {
                    this.#messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Default MFA method has been set successfully',
                    });
                    this.dialogRef.close(true);
                },
                error: (error: any) => {
                    this.error = 'Failed to set default MFA method. Please check the code and try again.';
                    console.error('Error setting default MFA method:', error);
                },
            });
    }

    protected readonly MfaType = MfaType;
}

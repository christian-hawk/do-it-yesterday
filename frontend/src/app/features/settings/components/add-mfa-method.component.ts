import { DialogBaseComponent } from '@/app/core/components';
import { Component, EventEmitter, Output, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { StepsModule } from 'primeng/steps';
import { MessageService } from 'primeng/api';
import { MfaSetupResponseDto, MfaSetupRequestDto, MfaVerifyRequestDto } from '@qc/shared/dto';
import { MfaType } from '@qc/shared/enums';
import { MfaService } from '@/app/core/services';
import { finalize } from 'rxjs/operators';
import {
    MfaMethodSelectorComponent,
    OtpVerificationComponent,
    SmsSetupComponent,
    TotpSetupComponent,
} from '@/app/shared/components';

@Component({
    selector: 'qc-add-mfa-method',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        StepsModule,
        MfaMethodSelectorComponent,
        TotpSetupComponent,
        SmsSetupComponent,
        OtpVerificationComponent,
    ],
    template: `
        <div class="dialog bg-white rounded-lg shadow-xl max-w-xl min-w-lg w-full">
            <div class="flex justify-between items-center p-6 border-b border-gray-200">
                <h2 class="text-xl font-bold">Add New MFA Method</h2>
                <button
                    type="button"
                    class="flex items-center opacity-30 hover:opacity-50 cursor-pointer"
                    (click)="close()"
                >
                    <i class="pi pi-times"></i>
                </button>
            </div>

            <div class="p-10">
                <qc-mfa-method-selector *ngIf="currentStep === 0" (methodSelected)="selectMethod($event)" />

                <qc-totp-setup
                    *ngIf="currentStep === 1 && selectedMethod === MfaType.TOTP"
                    [setupData]="setupResponse"
                    [isLoading]="isLoading"
                    [error]="error"
                    (continueToVerification)="goToStep(2)"
                    (tryAnotherMethod)="resetAndGoToMethodSelection()"
                />

                <qc-sms-setup
                    *ngIf="currentStep === 1 && selectedMethod === MfaType.SMS"
                    [phoneForm]="phoneForm"
                    [phoneFormSubmitted]="phoneFormSubmitted"
                    [isLoading]="isLoading"
                    [error]="error"
                    [setupSuccess]="!!setupResponse && !error"
                    (onSendCode)="onSmsSetup()"
                    (tryAnotherMethod)="resetAndGoToMethodSelection()"
                />

                <div *ngIf="currentStep === 2">
                    <p class="mb-10 opacity-50 text-center">
                        <ng-container *ngIf="selectedMethod === MfaType.SMS"
                            >Enter the verification code sent to your phone number.</ng-container
                        >
                        <ng-container *ngIf="selectedMethod === MfaType.TOTP"
                            >Enter the verification code from your authenticator device.</ng-container
                        >
                    </p>
                    <qc-otp-verification
                        #otpVerification
                        *ngIf="currentStep === 2"
                        [otpForm]="otpForm"
                        [otpFormSubmitted]="otpFormSubmitted"
                        [isLoading]="isLoading"
                        [error]="error"
                        [phoneNumber]="selectedMethod === MfaType.SMS && phoneForm.valid ? maskedPhoneNumber : null"
                        [showResend]="selectedMethod === MfaType.SMS"
                        [mfaMethodId]="setupResponse?.id || null"
                        (onVerify)="verifyOtp()"
                        (onResendCode)="resendCode()"
                    />
                </div>
            </div>
        </div>
    `,
})
export class AddMfaMethodComponent extends DialogBaseComponent {
    readonly #formBuilder = inject(FormBuilder);
    readonly #mfaService = inject(MfaService);
    readonly #messageService = inject(MessageService);

    @ViewChild('otpVerification') otpVerificationRef?: OtpVerificationComponent;
    @Output() mfaMethodAdded = new EventEmitter<void>();

    currentStep = 0;
    selectedMethod = '';
    isLoading = false;
    setupResponse: MfaSetupResponseDto | null = null;
    error = '';

    phoneForm: FormGroup = this.#formBuilder.group({
        phone: ['', [Validators.required]],
    });
    phoneFormSubmitted = false;

    otpForm: FormGroup;

    otpFormSubmitted = false;

    constructor() {
        super();
        this.otpForm = this.#formBuilder.group({
            code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
        });
    }

    get maskedPhoneNumber(): string | null {
        const phone = this.phoneForm.get('phone')?.value.e164Number;
        if (!phone) return null;

        const suffix = phone.slice(-3);
        const maskedPart = '*'.repeat(phone.length - 3);
        return `${maskedPart}${suffix}`;
    }

    selectMethod(method: string): void {
        this.selectedMethod = method;
        this.currentStep = 1;

        if (method === 'TOTP') {
            this.setupMfaMethod(MfaType.TOTP);
        }
    }

    setupMfaMethod(type: MfaType, identifier?: string): void {
        this.isLoading = true;
        this.error = '';

        const request: MfaSetupRequestDto = {
            type,
            ...(identifier && { identifier }),
        };

        this.#mfaService
            .setupMfaMethod(request)
            .pipe(finalize(() => (this.isLoading = false)))
            .subscribe({
                next: (response) => {
                    this.error = '';
                    this.setupResponse = response;
                    this.goToStep(type === MfaType.SMS ? 2 : 1);
                },
                error: (error) => {
                    this.handleSetupError(error, type);
                },
            });
    }

    private handleSetupError(error: any, type: MfaType): void {
        if (error.status === 409) {
            this.error = 'You have reached the maximum number of allowed MFA methods.';
        } else {
            this.error = `Failed to setup ${type} authentication. ${
                type === MfaType.SMS ? 'Please check your phone number and try again.' : 'Please try again.'
            }`;
        }
        console.error(`Error setting up ${type}:`, error);
    }

    onSmsSetup(): void {
        this.phoneFormSubmitted = true;
        if (this.phoneForm.invalid) {
            return;
        }
        const phoneNumber = this.phoneForm.get('phone')?.value.e164Number;
        this.setupMfaMethod(MfaType.SMS, phoneNumber);
    }

    verifyOtp(): void {
        this.otpFormSubmitted = true;

        if (this.otpForm.invalid || !this.setupResponse) {
            return;
        }

        const code = this.otpForm.get('code')?.value;
        this.isLoading = true;
        this.error = '';

        const request: MfaVerifyRequestDto = {
            code: code,
        };

        this.#mfaService
            .verifyOtp(this.setupResponse.id, request)
            .pipe(finalize(() => (this.isLoading = false)))
            .subscribe({
                next: () => {
                    this.#messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'MFA method has been verified and activated successfully',
                    });
                    this.mfaMethodAdded.emit();
                    this.dialogRef.close();
                },
                error: (error) => {
                    this.error = 'Failed to verify the code. Please try again.';
                    console.error('Error verifying code:', error);
                },
            });
    }

    goToStep(step: number): void {
        this.currentStep = step;
    }

    resetAndGoToMethodSelection(): void {
        this.resetAddState();
        this.goToStep(0);
    }

    resetAddState(): void {
        this.error = '';
        this.setupResponse = null;
    }

    resendCode(): void {
        if (!this.setupResponse?.id) {
            return;
        }

        this.#mfaService.requestOtp(this.setupResponse.id).subscribe({
            next: () => {
                this.otpVerificationRef?.onResendSuccess();
            },
            error: (error) => {
                this.otpVerificationRef?.onResendError();
                this.error = error.error?.message || 'Failed to resend code. Please try again.';
            },
        });
    }

    protected readonly MfaType = MfaType;
}

import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { StepsModule } from 'primeng/steps';
import { MenuItem } from 'primeng/api';
import { MfaSetupResponseDto, MfaVerifyRequestDto } from '@qc/shared/dto';
import {
    MfaMethodSelectorComponent,
    OtpVerificationComponent,
    SmsSetupComponent,
    TotpSetupComponent,
} from '@/app/shared/components/mfa';
import { MfaVerificationService } from '../services/mfa-verification.service';
import { MfaType } from '@qc/shared/enums';

@Component({
    selector: 'app-add-mfa-method',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        DialogModule,
        StepsModule,
        MfaMethodSelectorComponent,
        TotpSetupComponent,
        SmsSetupComponent,
        OtpVerificationComponent,
    ],
    template: `
        <p-dialog
            [(visible)]="visible"
            [style]="{ width: '500px' }"
            header="Add New MFA Method"
            [modal]="true"
            [draggable]="false"
            [resizable]="false"
            (onHide)="onDialogHide()"
        >
            <p-steps [model]="steps" [activeIndex]="currentStep" [readonly]="true" styleClass="mb-6"></p-steps>

            <app-mfa-method-selector
                *ngIf="currentStep === 0"
                (methodSelected)="selectMethod($event)"
            ></app-mfa-method-selector>
            
            <app-totp-setup
                *ngIf="currentStep === 1 && selectedMethod === 'TOTP'"
                [setupData]="setupResponse"
                [isLoading]="isLoading"
                [error]="error"
                (continueToVerification)="goToStep(2)"
                (tryAnotherMethod)="resetAndGoToMethodSelection()"
            ></app-totp-setup>
            
            <app-sms-setup
                *ngIf="currentStep === 1 && selectedMethod === 'SMS'"
                [phoneForm]="phoneForm"
                [phoneFormSubmitted]="phoneFormSubmitted"
                [isLoading]="isLoading"
                [error]="error"
                [setupSuccess]="!!setupResponse && !error"
                (onSendCode)="onSmsSetup()"
                (tryAnotherMethod)="resetAndGoToMethodSelection()"
                (continueToVerification)="goToStep(2)"
            ></app-sms-setup>
            
            <app-otp-verification
                *ngIf="currentStep === 2"
                [otpForm]="otpForm"
                [otpFormSubmitted]="otpFormSubmitted"
                [isLoading]="isLoading"
                [error]="error"
                [phoneNumber]="selectedMethod === 'SMS' && phoneForm.valid ? maskedPhoneNumber : null"
                (onVerify)="verifyOtp()"
            ></app-otp-verification>
        </p-dialog>
    `,
})
export class AddMfaMethodComponent {
    #formBuilder = inject(FormBuilder);
    #verificationService = inject(MfaVerificationService);

    @Input() visible = false;
    @Input() isLoading = false;
    @Input() setupResponse: MfaSetupResponseDto | null = null;
    @Input() error = '';

    @Output() visibleChange = new EventEmitter<boolean>();
    @Output() methodSelected = new EventEmitter<string>();
    @Output() smsSetup = new EventEmitter<string>();
    @Output() verifyCode = new EventEmitter<{ setupId: string; code: string }>();
    @Output() reset = new EventEmitter<void>();

    steps: MenuItem[] = [{ label: 'Choose Method' }, { label: 'Setup' }, { label: 'Verify' }];
    currentStep = 0;
    selectedMethod = '';

    phoneForm: FormGroup = this.#formBuilder.group({
        phone: ['', [Validators.required, Validators.pattern(/^\+[1-9]\d{1,14}$/)]],
    });
    phoneFormSubmitted = false;

    otpForm: FormGroup;

    otpFormSubmitted = false;

    constructor() {
        this.otpForm = this.#verificationService.createOtpForm();
    }

    get maskedPhoneNumber(): string | null {
        const phone = this.phoneForm.get('phone')?.value;
        if (!phone) return null;
        
        // Create a masked version of the phone number
        const suffix = phone.slice(-3);
        const maskedPart = '*'.repeat(phone.length - 3);
        return `${maskedPart}${suffix}`;
    }

    onDialogHide(): void {
        this.visibleChange.emit(false);
    }

    selectMethod(method: string): void {
        this.selectedMethod = method;
        this.currentStep = 1;
        this.methodSelected.emit(method);
    }

    onSmsSetup(): void {
        this.phoneFormSubmitted = true;

        if (this.phoneForm.invalid) {
            return;
        }

        const phoneNumber = this.phoneForm.get('phone')?.value;
        this.smsSetup.emit(phoneNumber);
    }

    verifyOtp(): void {
        this.otpFormSubmitted = true;

        if (this.otpForm.invalid || !this.setupResponse) {
            return;
        }

        const code = this.otpForm.get('code')?.value;
        this.verifyCode.emit({
            setupId: this.setupResponse.id,
            code,
        });
    }

    goToStep(step: number): void {
        this.currentStep = step;
    }

    resetAndGoToMethodSelection(): void {
        this.reset.emit();
        this.goToStep(0);
    }
}

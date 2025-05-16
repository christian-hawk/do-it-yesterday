import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputOtpModule } from 'primeng/inputotp';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

@Component({
    selector: 'app-otp-verification',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        ButtonModule,
        InputOtpModule,
        MessageModule,
        ProgressSpinnerModule,
    ],
    template: `
        <div class="p-4">
            <h2 class="text-lg font-bold text-center mb-4">Verify Authentication</h2>

            <form [formGroup]="otpForm" class="mb-6">
                <div class="mb-4">
                    <label for="otp" class="block text-sm text-center mb-2">
                        Enter the 6-digit verification code
                    </label>
                    <p *ngIf="phoneNumber" class="text-center mb-4 text-sm opacity-70">
                        Code sent to: {{ phoneNumber }}
                    </p>
                    <div class="flex justify-center">
                        <p-inputOtp
                            formControlName="code"
                            [length]="6"
                            [integerOnly]="true"
                            size="large"
                            (onChange)="onOtpChange($event)"
                        />
                    </div>
                    <small
                        *ngIf="otpFormSubmitted && otpForm.controls.code.errors?.['required']"
                        class="text-red-500 mt-2 block text-center"
                    >
                        Verification code is required
                    </small>
                    <small
                        *ngIf="otpFormSubmitted && otpForm.controls.code.errors?.['pattern']"
                        class="text-red-500 mt-2 block text-center"
                    >
                        Please enter a valid 6-digit code
                    </small>
                </div>
            </form>

            <div *ngIf="isLoading" class="flex justify-center my-4">
                <p-progressSpinner [style]="{ width: '50px', height: '50px' }"></p-progressSpinner>
            </div>

            <p-message *ngIf="error" severity="error" [text]="error" styleClass="w-full mb-4"></p-message>

            <p-button
                type="button"
                label="Verify"
                icon="pi pi-check"
                size="large"
                styleClass="w-full mt-12"
                [loading]="isLoading"
                [disabled]="otpForm.invalid"
                (click)="onVerify.emit()"
            />
        </div>
    `,
})
export class OtpVerificationComponent {
    @Input() otpForm!: FormGroup;
    @Input() otpFormSubmitted: boolean = false;
    @Input() isLoading: boolean = false;
    @Input() error: string = '';
    @Input() phoneNumber: string | null = null;

    @Output() onVerify = new EventEmitter<void>();

    onOtpChange(event: any): void {
        const value = event.value;
        if (value && value.length === 6 && /^\d{6}$/.test(value)) {
            this.onVerify.emit();
        }
    }
}

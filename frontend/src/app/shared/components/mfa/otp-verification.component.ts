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
    ProgressSpinnerModule
  ],
  template: `
    <div class="p-4">
      <h2 class="text-xl font-semibold text-gray-800 mb-4">Verify Authentication</h2>

      <form [formGroup]="otpForm" class="mb-6">
        <div class="mb-4">
          <label for="otp" class="block text-sm font-medium text-gray-700 mb-4">
            Enter the 6-digit verification code
          </label>
          <div class="flex justify-center">
            <p-inputOtp formControlName="code" [length]="6" [integerOnly]="true"></p-inputOtp>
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
        <p-progressSpinner [style]="{width: '50px', height: '50px'}"></p-progressSpinner>
      </div>

      <p-message
        *ngIf="error"
        severity="error"
        [text]="error"
        styleClass="w-full mb-4"
      ></p-message>

      <button
        pButton
        type="button"
        label="Verify"
        icon="pi pi-check"
        class="w-full"
        [loading]="isLoading"
        [disabled]="otpForm.invalid"
        (click)="onVerify.emit()"
      ></button>
    </div>
  `
})
export class OtpVerificationComponent {
  @Input() otpForm!: FormGroup;
  @Input() otpFormSubmitted: boolean = false;
  @Input() isLoading: boolean = false;
  @Input() error: string = '';
  
  @Output() onVerify = new EventEmitter<void>();
} 
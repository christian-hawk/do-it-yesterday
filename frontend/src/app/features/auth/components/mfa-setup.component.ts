import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MfaType } from '@qc/shared';
import { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { StepsModule } from 'primeng/steps';
import { AuthChallengeService } from '../../../core/services/auth-challenge.service';

import { AuthService } from '../../../core/services/auth.service';

@Component({
    selector: 'app-mfa-setup',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        InputTextModule,
        ButtonModule,
        CardModule,
        MessageModule,
        StepsModule,
    ],
    template: `
        <div class="flex justify-center items-center min-h-screen bg-gray-50">
            <div class="w-full max-w-md p-6">
                <div class="text-center mb-8">
                    <h1 class="text-3xl font-bold text-gray-800">Set Up Two-Factor Authentication</h1>
                    <p class="text-gray-600 mt-2">Enhance your account security</p>
                </div>

                <p-steps [model]="steps" [activeIndex]="currentStep" [readonly]="true" styleClass="mb-6"></p-steps>

                <div *ngIf="currentStep === 0" class="bg-white shadow-md rounded-lg p-8">
                    <h2 class="text-xl font-semibold text-gray-800 mb-4">Choose Authentication Method</h2>

                    <div class="flex flex-col gap-4">
                        <button
                            pButton
                            type="button"
                            label="Authenticator App (TOTP)"
                            icon="pi pi-mobile"
                            class="p-button-outlined p-button-secondary text-left"
                            (click)="selectMethod('TOTP')"
                        ></button>

                        <button
                            pButton
                            type="button"
                            label="SMS Verification"
                            icon="pi pi-comment"
                            class="p-button-outlined p-button-secondary text-left"
                            (click)="selectMethod('SMS')"
                        ></button>
                    </div>
                </div>

                <div *ngIf="currentStep === 1 && mfaMethod === 'TOTP'" class="bg-white shadow-md rounded-lg p-8">
                    <h2 class="text-xl font-semibold text-gray-800 mb-4">Set Up Authenticator App</h2>

                    <ol class="mb-6 space-y-4 text-gray-700">
                        <li>
                            <span class="font-medium">1.</span> Install an authenticator app like Google Authenticator,
                            Microsoft Authenticator, or Authy.
                        </li>
                        <li>
                            <span class="font-medium">2.</span> Scan the QR code below or enter the secret key manually.
                        </li>
                        <li>
                            <span class="font-medium">3.</span> Enter the 6-digit code displayed in your app to verify.
                        </li>
                    </ol>

                    <div *ngIf="otpAuthUri" class="flex flex-col items-center justify-center mb-6">
                        <div class="border border-gray-300 p-1 rounded bg-white mb-2">
                            <!-- Placeholder for QR code (in a real app, use a QR code library) -->
                            <div class="bg-gray-100 w-48 h-48 flex items-center justify-center text-center p-4">
                                QR Code would display here<br />
                                Please use the secret key below
                            </div>
                        </div>

                        <div class="text-sm text-gray-600 mt-2">
                            Secret key: <span class="font-mono bg-gray-100 p-1 rounded">{{ secretKey }}</span>
                        </div>
                    </div>

                    <button
                        pButton
                        type="button"
                        label="Continue to Verification"
                        class="w-full p-button-primary mt-4"
                        (click)="goToStep(2)"
                    ></button>
                </div>

                <div *ngIf="currentStep === 1 && mfaMethod === 'SMS'" class="bg-white shadow-md rounded-lg p-8">
                    <h2 class="text-xl font-semibold text-gray-800 mb-4">Set Up SMS Authentication</h2>

                    <form [formGroup]="phoneForm" class="mb-6">
                        <div class="mb-4">
                            <label for="phone" class="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                            <input
                                id="phone"
                                type="tel"
                                pInputText
                                formControlName="phone"
                                class="w-full"
                                placeholder="+1 (555) 123-4567"
                                [ngClass]="{
                                    'ng-invalid ng-dirty': phoneFormSubmitted && phoneForm.controls.phone.errors,
                                }"
                            />
                            <small
                                *ngIf="phoneFormSubmitted && phoneForm.controls.phone.errors?.['required']"
                                class="text-red-500"
                            >
                                Phone number is required
                            </small>
                            <small
                                *ngIf="phoneFormSubmitted && phoneForm.controls.phone.errors?.['pattern']"
                                class="text-red-500"
                            >
                                Please enter a valid phone number (e.g., +1234567890)
                            </small>
                        </div>
                    </form>

                    <p-message
                        *ngIf="errorMessage"
                        severity="error"
                        [text]="errorMessage"
                        styleClass="w-full mb-4"
                    ></p-message>

                    <button
                        pButton
                        type="button"
                        label="Send Verification Code"
                        class="w-full p-button-primary"
                        [loading]="loading"
                        (click)="setupSms()"
                    ></button>
                </div>

                <div *ngIf="currentStep === 2" class="bg-white shadow-md rounded-lg p-8">
                    <h2 class="text-xl font-semibold text-gray-800 mb-4">Verify Authentication</h2>

                    <form [formGroup]="otpForm" (ngSubmit)="verifyOtp()" class="mb-6">
                        <div class="mb-4">
                            <label for="otp" class="block text-sm font-medium text-gray-700 mb-2"
                                >Verification Code</label
                            >
                            <input
                                id="otp"
                                type="text"
                                pInputText
                                formControlName="code"
                                class="w-full text-center text-xl tracking-wider"
                                placeholder="000000"
                                [ngClass]="{ 'ng-invalid ng-dirty': otpFormSubmitted && otpForm.controls.code.errors }"
                            />
                            <small
                                *ngIf="otpFormSubmitted && otpForm.controls.code.errors?.['required']"
                                class="text-red-500"
                            >
                                Verification code is required
                            </small>
                            <small
                                *ngIf="otpFormSubmitted && otpForm.controls.code.errors?.['pattern']"
                                class="text-red-500"
                            >
                                Please enter a valid 6-digit code
                            </small>
                        </div>
                    </form>

                    <p-message
                        *ngIf="errorMessage"
                        severity="error"
                        [text]="errorMessage"
                        styleClass="w-full mb-4"
                    ></p-message>

                    <button
                        pButton
                        type="button"
                        label="Verify"
                        class="w-full p-button-primary"
                        [loading]="loading"
                        (click)="verifyOtp()"
                    ></button>
                </div>
            </div>
        </div>
    `,
})
export class MfaSetupComponent implements OnInit {
    readonly #authService = inject(AuthService);
    readonly #authChallengeService = inject(AuthChallengeService);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);

    steps: MenuItem[] = [{ label: 'Choose Method' }, { label: 'Setup' }, { label: 'Verify' }];
    currentStep = 0;
    mfaMethod = '';
    otpAuthUri = '';
    secretKey = '';
    loading = false;
    errorMessage = '';

    // Forms
    phoneForm: FormGroup;
    phoneFormSubmitted = false;

    otpForm: FormGroup;
    otpFormSubmitted = false;

    constructor() {
        this.phoneForm = this.#formBuilder.group({
            phone: ['', [Validators.required, Validators.pattern(/^\+[1-9]\d{1,14}$/)]],
        });

        this.otpForm = this.#formBuilder.group({
            code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
        });
    }

    ngOnInit(): void {
        const challenge = this.#authService.getCurrentChallenge();
        const authChallengeToken = this.#authService.getAuthChallengeToken();

        if (!challenge || !authChallengeToken || challenge.type !== 'MFAConfig') {
            this.#router.navigate(['/auth/login']);
        }
    }

    selectMethod(method: 'TOTP' | 'SMS'): void {
        this.mfaMethod = method;
        this.errorMessage = '';

        if (method === 'TOTP') {
            this.setupTotp();
        } else {
            this.goToStep(1);
        }
    }

    setupTotp(): void {
        this.loading = true;
        this.errorMessage = '';

        this.#authChallengeService.initMfaMethod({ type: MfaType.TOTP }).subscribe({
            next: ({ data }) => {
                this.loading = false;
                this.otpAuthUri = data.otpAuthUri!;
                this.secretKey = data.secretKey!;
                this.#authService.updateChallenge(data.authChallengeToken, data.challenge);
                this.goToStep(1);
            },
            error: (error) => {
                this.loading = false;
                if (error.status === 409) {
                    this.errorMessage = 'TOTP is already configured for your account.';
                } else {
                    this.errorMessage = 'An error occurred. Please try again.';
                }
            },
        });
    }

    setupSms(): void {
        this.phoneFormSubmitted = true;

        if (this.phoneForm.invalid) {
            return;
        }

        this.loading = true;
        this.errorMessage = '';

        const phone = this.phoneForm.get('phone')?.value;

        this.#authChallengeService
            .initMfaMethod({
                type: MfaType.SMS,
                identifier: phone,
            })
            .subscribe({
                next: ({ data }) => {
                    this.loading = false;
                    this.#authService.updateChallenge(data.authChallengeToken, data.challenge);
                    this.goToStep(2);
                },
                error: (error) => {
                    this.loading = false;
                    if (error.status === 409) {
                        this.errorMessage = 'SMS authentication is already configured for your account.';
                    } else if (error.status === 400) {
                        this.errorMessage = 'Invalid phone number format.';
                    } else {
                        this.errorMessage = 'An error occurred. Please try again.';
                    }
                },
            });
    }

    verifyOtp(): void {
        this.otpFormSubmitted = true;

        if (this.otpForm.invalid) {
            return;
        }

        this.loading = true;
        this.errorMessage = '';

        const code = this.otpForm.get('code')?.value;

        this.#authChallengeService.verifyMfaOtp({ code }).subscribe({
            next: ({ data }) => {
                if (data.challenge && data.challenge.type === 'DeviceVerification') {
                    this.loading = false;
                    this.#router.navigate(['/auth/device-verify']);
                } else {
                    this.#authService.completeLogin().subscribe({
                        next: () => {
                            this.loading = false;
                            this.#router.navigate(['/profile']);
                        },
                        error: (error) => {
                            this.loading = false;
                            this.errorMessage = 'Wystąpił błąd podczas finalizacji logowania. Spróbuj ponownie.';
                            console.error('Błąd podczas completeLogin', error);
                        },
                    });
                }
            },
            error: (error) => {
                this.loading = false;

                if (error.status === 401) {
                    this.errorMessage = 'Invalid verification code. Please try again.';
                } else if (error.status === 403) {
                    this.errorMessage = 'Too many failed attempts. Please try again later.';
                } else {
                    this.errorMessage = 'An error occurred. Please try again.';
                }
            },
        });
    }

    goToStep(step: number): void {
        this.currentStep = step;
        this.errorMessage = '';
    }
}

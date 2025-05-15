import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { StepsModule } from 'primeng/steps';
import { InputOtpModule } from 'primeng/inputotp';
import { QrCodeComponent } from 'ng-qrcode';

import { Store } from '@ngrx/store';
import { AuthSelectors, AuthActions } from '@/app/+state/auth';
import { filter, take } from 'rxjs/operators';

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
        InputOtpModule,
        RouterModule,
        QrCodeComponent,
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
                            class="p-button-outlined p-button-secondary text-left justify-start"
                            (click)="selectMethod('TOTP')"
                        ></button>

                        <button
                            pButton
                            type="button"
                            label="SMS Verification"
                            icon="pi pi-comment"
                            class="p-button-outlined p-button-secondary text-left justify-start"
                            (click)="selectMethod('SMS')"
                        ></button>
                    </div>
                </div>

                <div *ngIf="currentStep === 1 && mfaMethod === 'TOTP'" class="bg-white shadow-md rounded-lg p-8">
                    <h2 class="text-xl font-semibold text-gray-800 mb-4">Set Up Authenticator App</h2>

                    <ol class="mb-6 space-y-4 text-gray-700">
                        <li class="flex gap-2">
                            <span
                                class="flex items-center justify-center rounded-full bg-blue-100 text-blue-700 w-6 h-6 font-medium flex-shrink-0"
                                >1</span
                            >
                            <span
                                >Install an authenticator app like Google Authenticator, Microsoft Authenticator, or
                                Authy.</span
                            >
                        </li>
                        <li class="flex gap-2">
                            <span
                                class="flex items-center justify-center rounded-full bg-blue-100 text-blue-700 w-6 h-6 font-medium flex-shrink-0"
                                >2</span
                            >
                            <span>Scan the QR code below or enter the secret key manually.</span>
                        </li>
                        <li class="flex gap-2">
                            <span
                                class="flex items-center justify-center rounded-full bg-blue-100 text-blue-700 w-6 h-6 font-medium flex-shrink-0"
                                >3</span
                            >
                            <span>Enter the 6-digit code displayed in your app to verify.</span>
                        </li>
                    </ol>

                    <div *ngIf="otpAuthUri" class="flex flex-col items-center justify-center mb-6">
                        <div class="border border-gray-300 p-1 rounded bg-white mb-2">
                            <qr-code [value]="otpAuthUri" [size]="200"></qr-code>
                        </div>

                        <div class="text-sm text-gray-600 mt-2">
                            Secret key: <span class="font-mono bg-gray-100 p-1 rounded">{{ secretKey }}</span>
                        </div>
                    </div>

                    <button
                        pButton
                        type="button"
                        label="Continue to Verification"
                        icon="pi pi-arrow-right"
                        class="w-full mt-4"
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
                                class="text-red-500 mt-1 block"
                            >
                                Phone number is required
                            </small>
                            <small
                                *ngIf="phoneFormSubmitted && phoneForm.controls.phone.errors?.['pattern']"
                                class="text-red-500 mt-1 block"
                            >
                                Please enter a valid phone number (e.g., +1234567890)
                            </small>
                        </div>
                    </form>

                    <p-message
                        *ngIf="error$ | async"
                        severity="error"
                        [text]="(error$ | async) || ''"
                        styleClass="w-full mb-4"
                    ></p-message>

                    <button
                        pButton
                        type="button"
                        label="Send Verification Code"
                        icon="pi pi-send"
                        class="w-full"
                        [loading]="(isLoading$ | async) || false"
                        (click)="setupSms()"
                    ></button>
                </div>

                <div *ngIf="currentStep === 2" class="bg-white shadow-md rounded-lg p-8">
                    <h2 class="text-xl font-semibold text-gray-800 mb-4">Verify Authentication</h2>

                    <form [formGroup]="otpForm" (ngSubmit)="verifyOtp()" class="mb-6">
                        <div class="mb-4">
                            <label for="otp" class="block text-sm font-medium text-gray-700 mb-4"
                                >Enter the 6-digit verification code</label
                            >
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

                    <p-message
                        *ngIf="error$ | async"
                        severity="error"
                        [text]="(error$ | async) || ''"
                        styleClass="w-full mb-4"
                    ></p-message>

                    <button
                        pButton
                        type="button"
                        label="Verify"
                        icon="pi pi-check"
                        class="w-full"
                        [loading]="(isLoading$ | async) || false"
                        (click)="verifyOtp()"
                    ></button>
                </div>
            </div>
        </div>
    `,
})
export class MfaSetupComponent implements OnInit {
    readonly #store = inject(Store);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);

    steps: MenuItem[] = [{ label: 'Choose Method' }, { label: 'Setup' }, { label: 'Verify' }];
    currentStep = 0;
    mfaMethod = '';
    otpAuthUri = '';
    secretKey = '';

    isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);
    error$ = this.#store.select(AuthSelectors.selectAuthError);
    hasChallenge$ = this.#store.select(AuthSelectors.selectHasChallenge);
    challengeInfo$ = this.#store.select(AuthSelectors.selectChallengeInfo);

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
        this.hasChallenge$.subscribe((hasChallenge) => {
            if (!hasChallenge) {
                this.#router.navigate(['/auth/login']);
            }
        });

        this.challengeInfo$.subscribe((challengeInfo) => {
            if (!challengeInfo || (challengeInfo.type !== 'MFAConfig' && challengeInfo.type !== 'MFA')) {
                this.#router.navigate(['/auth/login']);
            }
        });

        // Subscribe to the store to get the TOTP data after initialization
        this.#store.select(AuthSelectors.selectTotpData).subscribe((data) => {
            if (data?.otpAuthUri && data?.secretKey) {
                this.otpAuthUri = data.otpAuthUri;
                this.secretKey = data.secretKey;
            }
        });
    }

    selectMethod(method: 'TOTP' | 'SMS'): void {
        this.mfaMethod = method;
        this.currentStep = 1;

        if (method === 'TOTP') {
            this.setupTotp();
        }
    }

    setupTotp(): void {
        // Dispatch the action to get the TOTP data from the API
        this.#store.dispatch(
            AuthActions.initiateMfaSetup({
                mfaType: 'TOTP',
            }),
        );
    }

    setupSms(): void {
        this.phoneFormSubmitted = true;

        if (this.phoneForm.invalid) {
            return;
        }

        this.#store.dispatch(
            AuthActions.initiateMfaSetup({
                mfaType: 'SMS',
                identifier: this.phoneForm.get('phone')?.value,
            }),
        );

        this.#store
            .select(AuthSelectors.selectIsLoading)
            .pipe(
                filter((isLoading) => !isLoading),
                take(1),
            )
            .subscribe(() => {
                this.goToStep(2);
            });
    }

    verifyOtp(): void {
        this.otpFormSubmitted = true;

        if (this.otpForm.invalid) {
            return;
        }

        this.#store.dispatch(
            AuthActions.verifyMfaCode({
                code: this.otpForm.get('code')?.value,
            }),
        );
    }

    goToStep(step: number): void {
        this.currentStep = step;
    }
}

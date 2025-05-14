import { Component, inject, OnInit, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { InputOtpModule } from 'primeng/inputotp';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Store } from '@ngrx/store';
import { AuthSelectors, AuthActions } from '@/app/+state/auth';

@Component({
    selector: 'app-mfa-verify',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        InputTextModule,
        ButtonModule,
        CardModule,
        MessageModule,
        InputOtpModule,
        RouterLink,
    ],
    template: `
        <div class="flex justify-center items-center min-h-screen bg-gray-50">
            <div class="w-full max-w-md p-6">
                <div class="text-center mb-8">
                    <h1 class="text-3xl font-bold text-gray-800">Two-Factor Authentication</h1>
                    <p class="text-gray-600 mt-2">Please enter the verification code</p>
                </div>

                <form [formGroup]="otpForm" (ngSubmit)="onSubmit()" class="bg-white shadow-md rounded-lg p-8">
                    <div class="mb-6">
                        <label for="otp" class="block text-sm font-medium text-gray-700 mb-4">Verification Code</label>
                        <div class="flex justify-center">
                            <p-inputOtp formControlName="code" [length]="6" [integerOnly]="true"></p-inputOtp>
                        </div>
                        <small
                            *ngIf="submitted && otpForm.controls.code.errors?.['required']"
                            class="text-red-500 block mt-2 text-center"
                        >
                            Verification code is required
                        </small>
                        <small
                            *ngIf="submitted && otpForm.controls.code.errors?.['pattern']"
                            class="text-red-500 block mt-2 text-center"
                        >
                            Please enter a valid code
                        </small>
                    </div>

                    <p class="text-gray-600 text-sm mb-6 text-center">
                        {{ otpMethodDescription }}
                    </p>

                    <p-message
                        *ngIf="error$ | async"
                        severity="error"
                        [text]="(error$ | async) || ''"
                        styleClass="w-full mb-4"
                    ></p-message>

                    <button
                        pButton
                        type="submit"
                        label="Verify"
                        class="w-full"
                        [loading]="(isLoading$ | async) || false"
                    ></button>

                    <div class="mt-6 text-center">
                        <a routerLink="/auth/login" class="text-blue-600 hover:text-blue-800 text-sm">Back to login</a>
                    </div>
                </form>
            </div>
        </div>
    `,
})
export class MfaVerifyComponent implements OnInit {
    readonly #store = inject(Store);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);
    readonly #destroyRef = inject(DestroyRef);

    otpForm: FormGroup;
    submitted = false;
    otpMethodDescription = 'Enter the verification code from your authenticator app.';

    isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);
    error$ = this.#store.select(AuthSelectors.selectAuthError);
    hasChallenge$ = this.#store.select(AuthSelectors.selectHasChallenge);
    challengeInfo$ = this.#store.select(AuthSelectors.selectChallengeInfo);

    constructor() {
        this.otpForm = this.#formBuilder.group({
            code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
        });
    }

    ngOnInit(): void {
        this.hasChallenge$.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe((hasChallenge) => {
            if (!hasChallenge) {
                console.log('MFA Verify: No challenge token, redirecting to login');
                this.#router.navigate(['/auth/login']);
            }
        });

        this.challengeInfo$.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe((challengeInfo) => {
            console.log('MFA Verify: Challenge info', challengeInfo);

            if (!challengeInfo || challengeInfo.type !== 'MFA') {
                console.log('MFA Verify: Not an MFA challenge');
                //this.#router.navigate(['/auth/login']);
                return;
            }

            if (challengeInfo.delivery === 'SMS') {
                this.otpMethodDescription = 'Enter the verification code sent to your phone.';
            } else if (challengeInfo.delivery === 'Email') {
                this.otpMethodDescription = 'Enter the verification code sent to your email.';
            } else {
                this.otpMethodDescription = 'Enter the verification code from your authenticator app.';
            }
        });
    }

    onSubmit(): void {
        this.submitted = true;

        if (this.otpForm.invalid) {
            return;
        }

        const code = this.otpForm.get('code')?.value;
        console.log('MFA Verify: Submitting verification code:', code);

        this.#store.dispatch(
            AuthActions.verifyMfaCode({
                code,
            }),
        );
    }
}
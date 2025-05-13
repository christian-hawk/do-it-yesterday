import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';

import { AuthService } from '../../../core/services/auth.service';
import { AuthChallengeService } from '../../../core/services/auth-challenge.service';

@Component({
    selector: 'app-mfa-verify',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule, InputTextModule, ButtonModule, CardModule, MessageModule],
    template: `
        <div class="flex justify-center items-center min-h-screen bg-gray-50">
            <div class="w-full max-w-md p-6">
                <div class="text-center mb-8">
                    <h1 class="text-3xl font-bold text-gray-800">Two-Factor Authentication</h1>
                    <p class="text-gray-600 mt-2">Please enter the verification code</p>
                </div>

                <form [formGroup]="otpForm" (ngSubmit)="onSubmit()" class="bg-white shadow-md rounded-lg p-8">
                    <div class="mb-6">
                        <label for="otp" class="block text-sm font-medium text-gray-700 mb-2">Verification Code</label>
                        <input
                            id="otp"
                            type="text"
                            pInputText
                            formControlName="code"
                            class="w-full text-center text-xl tracking-wider"
                            placeholder="Enter code"
                            [ngClass]="{ 'ng-invalid ng-dirty': submitted && otpForm.controls.code.errors }"
                        />
                        <small *ngIf="submitted && otpForm.controls.code.errors?.['required']" class="text-red-500">
                            Verification code is required
                        </small>
                        <small *ngIf="submitted && otpForm.controls.code.errors?.['pattern']" class="text-red-500">
                            Please enter a valid code
                        </small>
                    </div>

                    <p class="text-gray-600 text-sm mb-6">
                        {{ otpMethodDescription }}
                    </p>

                    <p-message
                        *ngIf="errorMessage"
                        severity="error"
                        [text]="errorMessage"
                        styleClass="w-full mb-4"
                    ></p-message>

                    <button
                        pButton
                        type="submit"
                        label="Verify"
                        class="w-full p-button-primary"
                        [loading]="loading"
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
    readonly #authService = inject(AuthService);
    readonly #authChallengeService = inject(AuthChallengeService);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);

    otpForm: FormGroup;
    loading = false;
    submitted = false;
    errorMessage = '';
    otpMethodDescription = 'Enter the verification code from your authenticator app.';

    constructor() {
        this.otpForm = this.#formBuilder.group({
            code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
        });
    }

    ngOnInit(): void {
        const challenge = this.#authService.getCurrentChallenge();
        const authChallengeToken = this.#authService.getAuthChallengeToken();

        if (!challenge || !authChallengeToken) {
            this.#router.navigate(['/auth/login']);
            return;
        }
        if (challenge.delivery === 'SMS') {
            this.otpMethodDescription = 'Enter the verification code sent to your phone.';
        } else if (challenge.delivery === 'Email') {
            this.otpMethodDescription = 'Enter the verification code sent to your email.';
        } else {
            this.otpMethodDescription = 'Enter the verification code from your authenticator app.';
        }
    }

    onSubmit(): void {
        this.submitted = true;
        this.errorMessage = '';

        if (this.otpForm.invalid) {
            return;
        }

        this.loading = true;

        this.#authChallengeService.verifyMfaOtp(this.otpForm.value).subscribe({
            next: ({ data }) => {
                this.#authService.updateChallenge(data.authChallengeToken, data.challenge);
                if (data.challenge && data.challenge.type === 'DeviceVerification') {
                    this.#router.navigate(['/auth/device-verify']);
                } else {
                    this.#authService.completeLogin().subscribe({
                        next: () => {
                            this.loading = false;
                            this.#router.navigate(['/profile']);
                        },
                        error: (error) => {
                            this.loading = false;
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
}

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
    selector: 'app-device-verify',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule, InputTextModule, ButtonModule, CardModule, MessageModule],
    template: `
        <div class="flex justify-center items-center min-h-screen bg-gray-50">
            <div class="w-full max-w-md p-6">
                <div class="text-center mb-8">
                    <h1 class="text-3xl font-bold text-gray-800">Verify New Device</h1>
                    <p class="text-gray-600 mt-2">We've detected a login from a new device</p>
                </div>

                <form [formGroup]="verifyForm" (ngSubmit)="onSubmit()" class="bg-white shadow-md rounded-lg p-8">
                    <div class="mb-6">
                        <p class="text-gray-700 mb-4">
                            For your security, we've sent a verification code to your email address. Please enter that
                            code below to verify this device.
                        </p>

                        <label for="code" class="block text-sm font-medium text-gray-700 mb-2">Verification Code</label>
                        <input
                            id="code"
                            type="text"
                            pInputText
                            formControlName="code"
                            class="w-full text-center text-xl tracking-wider"
                            placeholder="Enter code"
                            [ngClass]="{ 'ng-invalid ng-dirty': submitted && verifyForm.controls.code.errors }"
                        />
                        <small *ngIf="submitted && verifyForm.controls.code.errors?.['required']" class="text-red-500">
                            Verification code is required
                        </small>
                    </div>

                    <p-message
                        *ngIf="errorMessage"
                        severity="error"
                        [text]="errorMessage"
                        styleClass="w-full mb-4"
                    ></p-message>

                    <button
                        pButton
                        type="submit"
                        label="Verify Device"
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
export class DeviceVerifyComponent implements OnInit {
    readonly #authService = inject(AuthService);
    readonly #authChallengeService = inject(AuthChallengeService);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);

    verifyForm: FormGroup;
    loading = false;
    submitted = false;
    errorMessage = '';

    constructor() {
        this.verifyForm = this.#formBuilder.group({
            code: ['', Validators.required],
        });
    }

    ngOnInit(): void {
        const challenge = this.#authService.getCurrentChallenge();
        const authChallengeToken = this.#authService.getAuthChallengeToken();

        if (!challenge || !authChallengeToken || challenge.type !== 'DeviceVerification') {
            this.#router.navigate(['/auth/login']);
        }
    }

    onSubmit(): void {
        this.submitted = true;
        this.errorMessage = '';

        if (this.verifyForm.invalid) {
            return;
        }

        this.loading = true;

        this.#authChallengeService.verifyDevice(this.verifyForm.value).subscribe({
            next: ({ data }) => {
                this.#authService.updateChallenge(data.authChallengeToken, data.challenge);
                if (data.challenge) {
                    this.loading = false;
                    console.warn('Nieobsługiwane dodatkowe wyzwanie:', data.challenge);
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

                if (error.status === 400) {
                    this.errorMessage = 'Invalid verification code. Please try again.';
                } else {
                    this.errorMessage = 'An error occurred. Please try again.';
                }
            },
        });
    }
}

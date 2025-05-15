import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { RouterModule } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';

@Component({
    selector: 'app-forgot-password',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        InputTextModule,
        ButtonModule,
        CardModule,
        MessageModule,
        RouterModule,
    ],
    template: `
        <div class="flex justify-center items-center min-h-screen bg-gray-50">
            <div class="w-full max-w-md p-6">
                <div class="text-center mb-8">
                    <h1 class="text-3xl font-bold text-gray-800">Forgot Password</h1>
                    <p class="text-gray-600 mt-2">Enter your email to reset your password</p>
                </div>

                <form
                    *ngIf="!resetRequestSent"
                    [formGroup]="forgotPasswordForm"
                    (ngSubmit)="onSubmit()"
                    class="bg-white shadow-md rounded-lg p-8"
                >
                    <div class="mb-6">
                        <label for="email" class="block text-sm font-medium text-gray-700 mb-2">Email</label>
                        <input
                            id="email"
                            type="email"
                            pInputText
                            formControlName="email"
                            class="w-full"
                            placeholder="Enter your email"
                            [ngClass]="{ 'ng-invalid ng-dirty': submitted && forgotPasswordForm.controls.email.errors }"
                        />
                        <small
                            *ngIf="submitted && forgotPasswordForm.controls.email.errors?.['required']"
                            class="text-red-500 mt-1 block"
                        >
                            Email is required
                        </small>
                        <small
                            *ngIf="submitted && forgotPasswordForm.controls.email.errors?.['email']"
                            class="text-red-500 mt-1 block"
                        >
                            Please enter a valid email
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
                        label="Reset Password"
                        icon="pi pi-envelope"
                        class="w-full"
                        [loading]="loading"
                    ></button>

                    <div class="mt-6 text-center">
                        <a routerLink="/auth/login" class="text-blue-600 hover:text-blue-800 text-sm">Back to login</a>
                    </div>
                </form>

                <div *ngIf="resetRequestSent" class="bg-white shadow-md rounded-lg p-8 text-center">
                    <div class="text-green-500 text-5xl mb-4">
                        <i class="pi pi-check-circle"></i>
                    </div>
                    <h2 class="text-2xl font-bold text-gray-800 mb-4">Check Your Email</h2>
                    <p class="text-gray-600 mb-6">
                        If an account exists with that email, we've sent instructions on how to reset your password.
                    </p>
                    <button
                        pButton
                        type="button"
                        label="Back to Login"
                        icon="pi pi-sign-in"
                        routerLink="/auth/login"
                    ></button>
                </div>
            </div>
        </div>
    `,
})
export class ForgotPasswordComponent {
    readonly #authService = inject(AuthService);
    readonly #formBuilder = inject(FormBuilder);

    forgotPasswordForm: FormGroup;
    loading = false;
    submitted = false;
    errorMessage = '';
    resetRequestSent = false;

    constructor() {
        this.forgotPasswordForm = this.#formBuilder.group({
            email: ['', [Validators.required, Validators.email]],
        });
    }

    onSubmit(): void {
        this.submitted = true;
        this.errorMessage = '';

        if (this.forgotPasswordForm.invalid) {
            return;
        }

        this.loading = true;

        this.#authService.forgotPassword(this.forgotPasswordForm.value).subscribe({
            next: () => {
                this.loading = false;
                this.resetRequestSent = true;
            },
            error: (error) => {
                this.loading = false;
                this.resetRequestSent = true;
            },
        });
    }
}

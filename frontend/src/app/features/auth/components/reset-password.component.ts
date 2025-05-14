import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { PasswordModule } from 'primeng/password';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';

import { AuthService } from '../../../core/services/auth.service';

@Component({
    selector: 'app-reset-password',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        InputTextModule,
        ButtonModule,
        PasswordModule,
        CardModule,
        MessageModule,
        RouterModule,
    ],
    template: `
        <div class="flex justify-center items-center min-h-screen bg-gray-50">
            <div class="w-full max-w-md p-6">
                <div class="text-center mb-8">
                    <h1 class="text-3xl font-bold text-gray-800">Reset Password</h1>
                    <p class="text-gray-600 mt-2">Create a new password for your account</p>
                </div>

                <form
                    *ngIf="!resetSuccessful"
                    [formGroup]="resetPasswordForm"
                    (ngSubmit)="onSubmit()"
                    class="bg-white shadow-md rounded-lg p-8"
                >
                    <div class="mb-6">
                        <label for="password" class="block text-sm font-medium text-gray-700 mb-2">New Password</label>
                        <p-password
                            id="password"
                            formControlName="newPassword"
                            [toggleMask]="true"
                            styleClass="w-full"
                            inputStyleClass="w-full"
                            placeholder="Enter your new password"
                            [ngClass]="{
                                'ng-invalid ng-dirty': submitted && resetPasswordForm.controls.newPassword.errors,
                            }"
                            [feedback]="true"
                        ></p-password>
                        <small
                            *ngIf="submitted && resetPasswordForm.controls.newPassword.errors?.['required']"
                            class="text-red-500 mt-1 block"
                        >
                            Password is required
                        </small>
                        <small
                            *ngIf="submitted && resetPasswordForm.controls.newPassword.errors?.['minlength']"
                            class="text-red-500 mt-1 block"
                        >
                            Password must be at least 8 characters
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
                        icon="pi pi-lock"
                        class="w-full"
                        [loading]="loading"
                    ></button>
                </form>

                <div *ngIf="resetSuccessful" class="bg-white shadow-md rounded-lg p-8 text-center">
                    <div class="text-green-500 text-5xl mb-4">
                        <i class="pi pi-check-circle"></i>
                    </div>
                    <h2 class="text-2xl font-bold text-gray-800 mb-4">Password Reset Successful!</h2>
                    <p class="text-gray-600 mb-6">
                        Your password has been reset successfully. You can now log in with your new password.
                    </p>
                    <button
                        pButton
                        type="button"
                        label="Go to Login"
                        icon="pi pi-sign-in"
                        routerLink="/auth/login"
                    ></button>
                </div>
            </div>
        </div>
    `,
})
export class ResetPasswordComponent implements OnInit {
    readonly #authService = inject(AuthService);
    readonly #route = inject(ActivatedRoute);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);

    resetPasswordForm: FormGroup;
    token = '';
    loading = false;
    submitted = false;
    errorMessage = '';
    resetSuccessful = false;

    constructor() {
        this.resetPasswordForm = this.#formBuilder.group({
            newPassword: ['', [Validators.required, Validators.minLength(8)]],
        });
    }

    ngOnInit(): void {
        this.token = this.#route.snapshot.paramMap.get('token') || '';

        if (!this.token) {
            this.#router.navigate(['/auth/login']);
        }
    }

    onSubmit(): void {
        this.submitted = true;
        this.errorMessage = '';

        if (this.resetPasswordForm.invalid) {
            return;
        }

        this.loading = true;

        const { newPassword } = this.resetPasswordForm.value;

        this.#authService.resetPassword({ token: this.token, newPassword }).subscribe({
            next: () => {
                this.loading = false;
                this.resetSuccessful = true;
            },
            error: (error) => {
                this.loading = false;

                if (error.status === 400) {
                    this.errorMessage = 'Invalid or expired token. Please request a new password reset.';
                } else {
                    this.errorMessage = 'An error occurred. Please try again.';
                }
            },
        });
    }
}

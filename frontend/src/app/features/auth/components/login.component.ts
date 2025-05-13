import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { PasswordModule } from 'primeng/password';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';

import { AuthService } from '../../../core/services/auth.service';

@Component({
    selector: 'app-login',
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
    ],
    template: `
        <div class="flex justify-center items-center min-h-screen bg-gray-50">
            <div class="w-full max-w-md p-6">
                <div class="text-center mb-8">
                    <h1 class="text-3xl font-bold text-gray-800">Welcome</h1>
                    <p class="text-gray-600 mt-2">Sign in to your account</p>
                </div>

                <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="bg-white shadow-md rounded-lg p-8">
                    <div class="mb-6">
                        <label for="email" class="block text-sm font-medium text-gray-700 mb-2">Email</label>
                        <input
                            id="email"
                            type="email"
                            pInputText
                            formControlName="email"
                            class="w-full"
                            [ngClass]="{ 'ng-invalid ng-dirty': submitted && loginForm.controls.email.errors }"
                        />
                        <small *ngIf="submitted && loginForm.controls.email.errors?.['required']" class="text-red-500">
                            Email is required
                        </small>
                        <small *ngIf="submitted && loginForm.controls.email.errors?.['email']" class="text-red-500">
                            Please enter a valid email
                        </small>
                    </div>

                    <div class="mb-6">
                        <label for="password" class="block text-sm font-medium text-gray-700 mb-2">Password</label>
                        <p-password
                            id="password"
                            formControlName="password"
                            [feedback]="false"
                            [toggleMask]="true"
                            styleClass="w-full"
                            inputStyleClass="w-full"
                            [ngClass]="{ 'ng-invalid ng-dirty': submitted && loginForm.controls.password.errors }"
                        ></p-password>
                        <small
                            *ngIf="submitted && loginForm.controls.password.errors?.['required']"
                            class="text-red-500"
                        >
                            Password is required
                        </small>
                    </div>

                    <div class="text-right mb-4">
                        <a routerLink="/auth/forgot-password" class="text-blue-600 hover:text-blue-800 text-sm">
                            Forgot password?
                        </a>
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
                        label="Sign In"
                        class="w-full p-button-primary"
                        [loading]="loading"
                    ></button>

                    <div class="mt-6 text-center">
                        <span class="text-gray-600 text-sm">Don't have an account?</span>
                        <a routerLink="/auth/register" class="text-blue-600 hover:text-blue-800 text-sm ml-1"
                            >Sign up</a
                        >
                    </div>
                </form>
            </div>
        </div>
    `,
})
export class LoginComponent {
    readonly #authService = inject(AuthService);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);

    loginForm: FormGroup;
    loading = false;
    submitted = false;
    errorMessage = '';

    constructor() {
        this.loginForm = this.#formBuilder.group({
            email: ['', [Validators.required, Validators.email]],
            password: ['', Validators.required],
        });
    }

    onSubmit(): void {
        this.submitted = true;
        this.errorMessage = '';

        if (this.loginForm.invalid) {
            return;
        }

        this.loading = true;

        this.#authService.login(this.loginForm.value).subscribe({
            next: (response) => {
                this.loading = false;

                if (response.challenge) {
                    switch (response.challenge.type) {
                        case 'MFA':
                            this.#router.navigate(['/auth/mfa-verify']);
                            break;
                        case 'MFAConfig':
                            this.#router.navigate(['/auth/mfa-setup']);
                            break;
                        case 'DeviceVerification':
                            this.#router.navigate(['/auth/device-verify']);
                            break;
                        default:
                            this.#router.navigate(['/profile']);
                    }
                } else {
                    this.#router.navigate(['/profile']);
                }
            },
            error: (error) => {
                this.loading = false;

                if (error.status === 401) {
                    this.errorMessage = 'Invalid email or password';
                } else {
                    this.errorMessage = 'An error occurred. Please try again.';
                }
            },
        });
    }
}
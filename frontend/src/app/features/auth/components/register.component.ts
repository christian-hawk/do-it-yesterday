import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { PasswordModule } from 'primeng/password';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { RouterModule } from '@angular/router';

import { UserService } from '../../../core/services/user.service';

@Component({
    selector: 'app-register',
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
                    <h1 class="text-3xl font-bold text-gray-800">Create Account</h1>
                    <p class="text-gray-600 mt-2">Sign up for a new account</p>
                </div>

                <form
                    *ngIf="!registrationSuccessful"
                    [formGroup]="registerForm"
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
                            [ngClass]="{ 'ng-invalid ng-dirty': submitted && registerForm.controls.email.errors }"
                        />
                        <small
                            *ngIf="submitted && registerForm.controls.email.errors?.['required']"
                            class="text-red-500 mt-1 block"
                        >
                            Email is required
                        </small>
                        <small
                            *ngIf="submitted && registerForm.controls.email.errors?.['email']"
                            class="text-red-500 mt-1 block"
                        >
                            Please enter a valid email
                        </small>
                    </div>

                    <div class="mb-6">
                        <label for="password" class="block text-sm font-medium text-gray-700 mb-2">Password</label>
                        <p-password
                            id="password"
                            formControlName="password"
                            [toggleMask]="true"
                            styleClass="w-full"
                            inputStyleClass="w-full"
                            placeholder="Create a strong password"
                            [ngClass]="{ 'ng-invalid ng-dirty': submitted && registerForm.controls.password.errors }"
                            [feedback]="true"
                        ></p-password>
                        <small
                            *ngIf="submitted && registerForm.controls.password.errors?.['required']"
                            class="text-red-500 mt-1 block"
                        >
                            Password is required
                        </small>
                        <small
                            *ngIf="submitted && registerForm.controls.password.errors?.['minlength']"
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
                        label="Create Account"
                        icon="pi pi-user-plus"
                        class="w-full"
                        [loading]="loading"
                    ></button>

                    <div class="mt-6 text-center">
                        <span class="text-gray-600 text-sm">Already have an account?</span>
                        <a routerLink="/auth/login" class="text-blue-600 hover:text-blue-800 text-sm ml-1">Sign in</a>
                    </div>
                </form>

                <div *ngIf="registrationSuccessful" class="bg-white shadow-md rounded-lg p-8 text-center">
                    <div class="text-green-500 text-5xl mb-4">
                        <i class="pi pi-check-circle"></i>
                    </div>
                    <h2 class="text-2xl font-bold text-gray-800 mb-4">Registration Successful!</h2>
                    <p class="text-gray-600 mb-6">
                        Please check your email to activate your account. We've sent a verification link to your email
                        address.
                    </p>
                    <button
                        pButton
                        type="button"
                        label="Back to Login"
                        icon="pi pi-sign-in"
                        class="p-button-primary"
                        routerLink="/auth/login"
                    ></button>
                </div>
            </div>
        </div>
    `,
})
export class RegisterComponent {
    readonly #userService = inject(UserService);
    readonly #formBuilder = inject(FormBuilder);

    registerForm: FormGroup;
    loading = false;
    submitted = false;
    errorMessage = '';
    registrationSuccessful = false;

    constructor() {
        this.registerForm = this.#formBuilder.group({
            email: ['', [Validators.required, Validators.email]],
            password: ['', [Validators.required, Validators.minLength(8)]],
        });
    }

    onSubmit(): void {
        this.submitted = true;
        this.errorMessage = '';

        if (this.registerForm.invalid) {
            return;
        }

        this.loading = true;

        const { email, password } = this.registerForm.value;

        this.#userService.register(email, password).subscribe({
            next: () => {
                this.loading = false;
                this.registrationSuccessful = true;
            },
            error: (error) => {
                this.loading = false;

                if (error.status === 409) {
                    this.errorMessage = 'Email already exists';
                } else if (error.status === 400) {
                    this.errorMessage = 'Invalid input. Please check your information.';
                } else {
                    this.errorMessage = 'An error occurred. Please try again.';
                }
            },
        });
    }
}

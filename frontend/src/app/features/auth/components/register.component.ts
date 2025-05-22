import { AuthWrapperComponent } from '@/app/features/auth/components/auth-wrapper.component';
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { RouterModule } from '@angular/router';

import { UserService } from '../../../core/services/user.service';
import { StrongPasswordCreationComponent } from '@/app/shared/components/password-input/strong-password-creation.component';

@Component({
    selector: 'app-register',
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
        AuthWrapperComponent,
        StrongPasswordCreationComponent,
    ],
    template: `
        <app-auth-wrapper viewName="register">
            <div class="flex justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <form *ngIf="!registrationSuccessful" [formGroup]="registerForm" (ngSubmit)="onSubmit()">
                        <div class="mb-18">
                            <h1 class="text-2xl font-bold">Get Started</h1>
                            <p class="opacity-50 mt-2">Welcome, let's create your account</p>
                        </div>
                        <div class="my-4">
                            <input
                                id="email"
                                type="email"
                                pInputText
                                formControlName="email"
                                class="w-full"
                                placeholder="Enter your email"
                                pSize="large"
                                [ngClass]="{ 'ng-invalid ng-dirty': submitted && registerForm.controls.email.errors }"
                            />
                            <small
                                *ngIf="submitted && registerForm.controls.email.errors?.['required']"
                                class="text-rose-500 mt-1 block"
                            >
                                Email is required
                            </small>
                            <small
                                *ngIf="submitted && registerForm.controls.email.errors?.['email']"
                                class="text-rose-500 mt-1 block"
                            >
                                Please enter a valid email
                            </small>
                        </div>

                        <div class="my-4">
                            <app-strong-password-creation
                                formControlName="password"
                                [submitted]="submitted"
                            ></app-strong-password-creation>
                        </div>

                        <div class="my-12">
                            <p-message
                                *ngIf="errorMessage"
                                severity="error"
                                size="large"
                                icon="pi pi-exclamation-circle"
                                [text]="errorMessage"
                                styleClass="w-full mb-4 w-full place-items-center"
                            />

                            <p-button
                                type="submit"
                                size="large"
                                label="Sign Up"
                                styleClass="w-full"
                                [loading]="isLoading"
                            />
                        </div>

                        <div class="mt-6 text-center">
                            <span class="opacity-50 text-sm">Already have an account?</span>
                            <a routerLink="/auth/login" class="hover:underline font-bold text-sm ml-1">Sign in</a>
                        </div>
                    </form>
                    <div *ngIf="registrationSuccessful">
                        <div class="text-lime-500 mb-6 text-center">
                            <i class="pi pi-check-circle" style="font-size: 2.5rem"></i>
                        </div>
                        <div class="mb-18 text-center">
                            <h1 class="text-2xl font-bold">Registration Successful!</h1>
                            <p class="opacity-50 mt-2">
                                Please check your email to activate your account. We've sent a verification link to your
                                email address.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </app-auth-wrapper>
    `,
})
export class RegisterComponent {
    readonly #userService = inject(UserService);
    readonly #formBuilder = inject(FormBuilder);

    public readonly registerForm: FormGroup;

    public isLoading = false;
    public submitted = false;
    public errorMessage = '';
    public registrationSuccessful = false;

    constructor() {
        this.registerForm = this.#formBuilder.group({
            email: ['', [Validators.required, Validators.email]],
            password: ['', Validators.required],
        });
    }

    onSubmit(): void {
        this.submitted = true;
        this.errorMessage = '';

        if (this.registerForm.invalid) {
            return;
        }

        this.isLoading = true;

        const { email, password } = this.registerForm.value;

        this.#userService.register(email, password).subscribe({
            next: () => {
                this.isLoading = false;
                this.registrationSuccessful = true;
            },
            error: (error) => {
                this.isLoading = false;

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

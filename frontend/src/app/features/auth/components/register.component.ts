import { AuthWrapperComponent } from '@/app/features/auth/components/auth-wrapper.component';
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    FormsModule,
    ReactiveFormsModule,
    FormGroup,
    FormBuilder,
    Validators,
    ValidationErrors,
    AbstractControl,
} from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { PasswordModule } from 'primeng/password';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { RouterModule } from '@angular/router';

import { UserService } from '../../../core/services/user.service';

export function strongPasswordValidator(): ValidationErrors | null {
    return (control: AbstractControl): ValidationErrors | null => {
        const value = control.value;

        if (!value) {
            return null;
        }
        const passwordRegex = /^(?=.*[A-Z].*[A-Z])(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])(?=.*[0-9])(?=.{12,}).*$/;
        const hasMinLength = value.length >= 12;
        const hasUppercaseLetters = (value.match(/[A-Z]/g) || []).length >= 2;
        const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(value);
        const hasDigit = /[0-9]/.test(value);

        if (!passwordRegex.test(value)) {
            return {
                strongPassword: true,
                hasMinLength,
                hasUppercaseLetters,
                hasSpecialChar,
                hasDigit,
            };
        }

        return null;
    };
}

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
        AuthWrapperComponent,
    ],
    styles: `
        .password-requirements {
            font-size: 0.875rem;
            margin-top: 10px;
            ul {
                padding: 0 0 0 5px;
                margin-top: 5px;
            }
            li {
                margin-bottom: 1px;
                position: relative;
                padding-left: 20px;
            }
            li::before {
                content: '•';
                position: absolute;
                left: 0;
                top: -2px;
                font-size: 1.2em;
            }
            .text-lime-500::before {
                content: '✓';
            }

            .text-rose-500::before {
                content: '✗';
            }
        }
    `,
    template: `
        <app-auth-wrapper viewName="register">
            <div class="flex justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <form *ngIf="!registrationSuccessful" [formGroup]="registerForm" (ngSubmit)="onSubmit()">
                        <div class="mb-18">
                            <h1 class="text-2xl font-bold">Get Started</h1>
                            <p class="opacity-50 mt-2">Welcome, let’s create your account</p>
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
                            <p-password
                                id="password"
                                formControlName="password"
                                [toggleMask]="true"
                                styleClass="w-full"
                                inputStyleClass="w-full"
                                placeholder="Create a strong password"
                                size="large"
                                [ngClass]="{
                                    'ng-invalid ng-dirty': submitted && registerForm.controls.password.errors,
                                }"
                                [feedback]="true"
                            >
                                <ng-template #footer>
                                    <div class="password-requirements mt-2">
                                        <ul class="list-unstyled ps-3">
                                            <li [ngClass]="getRequirementClass('hasMinLength')">
                                                At least 12 characters
                                            </li>
                                            <li [ngClass]="getRequirementClass('hasUppercaseLetters')">
                                                At least 2 uppercase letters
                                            </li>
                                            <li [ngClass]="getRequirementClass('hasSpecialChar')">
                                                At least 1 special character (!&#64;#$%^&*...)
                                            </li>
                                            <li [ngClass]="getRequirementClass('hasDigit')">At least 1 number</li>
                                        </ul>
                                    </div>
                                </ng-template>
                            </p-password>
                            <small
                                *ngIf="submitted && registerForm.controls.password.errors?.['required']"
                                class="text-rose-500 mt-1 block"
                            >
                                Password is required
                            </small>
                            <small
                                *ngIf="submitted && registerForm.controls.password.errors?.['minlength']"
                                class="text-rose-500 mt-1 block"
                            >
                                Password must be at least 8 characters
                            </small>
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
                                [loading]="loading"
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
                        <p-button
                            type="button"
                            label="Back to Login"
                            icon="pi pi-sign-in"
                            routerLink="/auth/login"
                            size="large"
                            styleClass="w-full"
                        />
                    </div>
                </div>
            </div>
        </app-auth-wrapper>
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
            password: ['', [Validators.required, strongPasswordValidator()]],
        });
    }

    getRequirementClass(requirement: string): string {
        const passwordControl = this.registerForm.controls.password;
        if (!passwordControl.value) {
            return 'opacity-50';
        }
        const value = String(passwordControl.value);
        switch (requirement) {
            case 'hasMinLength':
                return value.length >= 12 ? 'text-lime-500' : 'text-rose-500';
            case 'hasUppercaseLetters':
                return (value.match(/[A-Z]/g) || []).length >= 2 ? 'text-lime-500' : 'text-rose-500';
            case 'hasSpecialChar':
                return /[!&#64;#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(value) ? 'text-lime-500' : 'text-rose-500';
            case 'hasDigit':
                return /[0-9]/.test(value) ? 'text-lime-500' : 'text-rose-500';
            default:
                return 'text-muted';
        }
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

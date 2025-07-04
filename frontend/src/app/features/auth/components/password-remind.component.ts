import { AuthService } from '@/app/core/services';
import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { AuthWrapperComponent } from './auth-wrapper.component';

@Component({
    selector: 'qc-password-remind',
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
    ],
    template: `
        <qc-auth-wrapper viewName="remind-password">
            <div class="flex justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <form *ngIf="!resetRequestSent" [formGroup]="forgotPasswordForm" (ngSubmit)="onSubmit()">
                        <div class="mb-18">
                            <h1 class="text-2xl font-bold">Forgot Password</h1>
                            <p class="opacity-50 mt-2">Enter your email to reset your password</p>
                        </div>
                        <div class="mb-6">
                            <input
                                id="email"
                                type="email"
                                pInputText
                                formControlName="email"
                                class="w-full"
                                placeholder="Enter your email"
                                pSize="large"
                                [ngClass]="{
                                    'ng-invalid ng-dirty': submitted && forgotPasswordForm.controls.email.errors,
                                }"
                            />
                            <small
                                *ngIf="submitted && forgotPasswordForm.controls.email.errors?.['required']"
                                class="text-rose-500 text-xs mt-1 block"
                            >
                                Email is required
                            </small>
                            <small
                                *ngIf="submitted && forgotPasswordForm.controls.email.errors?.['email']"
                                class="text-rose-500 text-xs mt-1 block"
                            >
                                Please enter a valid email
                            </small>
                        </div>

                        <div class="my-12">
                            <div *ngIf="errorMessage" class="mb-4">
                                <p-message
                                    severity="error"
                                    size="large"
                                    icon="pi pi-exclamation-circle"
                                    [text]="errorMessage || ''"
                                    styleClass="w-full place-items-center"
                                />
                            </div>
                            <p-button
                                type="submit"
                                label="Reset Password"
                                [loading]="isLoading"
                                size="large"
                                styleClass="w-full"
                            />
                        </div>

                        <div class="mt-15 text-center">
                            <a routerLink="/auth/login" class="hover:underline  opacity-25">Back to login</a>
                        </div>
                    </form>

                    <div *ngIf="resetRequestSent">
                        <div class="text-lime-500 mb-6 text-center">
                            <i class="pi pi-check-circle" style="font-size: 2.5rem"></i>
                        </div>
                        <div class="mb-18 text-center">
                            <h1 class="text-2xl font-bold">Check Your Email</h1>
                            <p class="opacity-50 mt-2">
                                If an account exists with that email, we've sent instructions on how to reset your
                                password.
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
        </qc-auth-wrapper>
    `,
})
export class PasswordRemindComponent {
    readonly #authService = inject(AuthService);
    readonly #formBuilder = inject(FormBuilder);

    public forgotPasswordForm: FormGroup;
    public isLoading = false;
    public submitted = false;
    public errorMessage = '';
    public resetRequestSent = false;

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

        this.isLoading = true;

        this.#authService.forgotPassword(this.forgotPasswordForm.value).subscribe({
            next: () => {
                this.isLoading = false;
                this.resetRequestSent = true;
            },
            error: () => {
                this.isLoading = false;
                this.resetRequestSent = true;
            },
        });
    }
}

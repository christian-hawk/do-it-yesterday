import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { PasswordModule } from 'primeng/password';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { RouterModule } from '@angular/router';

import { Store } from '@ngrx/store';
import { AuthSelectors, AuthActions } from '@/app/+state/auth';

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
        RouterModule,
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
                            placeholder="Enter your email"
                            [ngClass]="{ 'ng-invalid ng-dirty': submitted && loginForm.controls.email.errors }"
                        />
                        <small
                            *ngIf="submitted && loginForm.controls.email.errors?.['required']"
                            class="text-red-500 mt-1 block"
                        >
                            Email is required
                        </small>
                        <small
                            *ngIf="submitted && loginForm.controls.email.errors?.['email']"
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
                            [feedback]="false"
                            [toggleMask]="true"
                            styleClass="w-full"
                            inputStyleClass="w-full"
                            placeholder="Enter your password"
                            [ngClass]="{ 'ng-invalid ng-dirty': submitted && loginForm.controls.password.errors }"
                        ></p-password>
                        <small
                            *ngIf="submitted && loginForm.controls.password.errors?.['required']"
                            class="text-red-500 mt-1 block"
                        >
                            Password is required
                        </small>
                    </div>

                    <div class="text-right mb-4">
                        <a routerLink="/auth/forgot-password" class="text-blue-600 hover:text-blue-800 text-sm">
                            Forgot password?
                        </a>
                    </div>

                    <div *ngIf="error$ | async as errorMessage" class="mb-4">
                        <p-message
                            severity="error"
                            [text]="errorMessage || 'Authentication failed'"
                            styleClass="w-full"
                        ></p-message>
                    </div>

                    <button
                        pButton
                        type="submit"
                        label="Sign In"
                        icon="pi pi-sign-in"
                        class="w-full"
                        [loading]="(isLoading$ | async) || false"
                        [disabled]="(isLoading$ | async) || false"
                    ></button>

                    <div class="mt-6 text-center">
                        <span class="text-gray-600 text-sm">Don't have an account?</span>
                        <a routerLink="/auth/register" class="text-blue-600 hover:text-blue-800 text-sm ml-1">
                            Sign up
                        </a>
                    </div>
                </form>
            </div>
        </div>
    `,
})
export class LoginComponent implements OnInit {
    readonly #formBuilder = inject(FormBuilder);
    readonly #store = inject(Store);

    loginForm!: FormGroup;
    submitted = false;

    isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);
    error$ = this.#store.select(AuthSelectors.selectAuthError);

    ngOnInit(): void {
        this.loginForm = this.#formBuilder.group({
            email: ['', [Validators.required, Validators.email]],
            password: ['', Validators.required],
        });
    }

    onSubmit(): void {
        this.submitted = true;

        if (this.loginForm.invalid) {
            return;
        }

        this.loginForm.markAsPristine();
        this.#store.dispatch(AuthActions.clearChallenge());
        this.#store.dispatch(AuthActions.login({ credentials: this.loginForm.value }));
    }
}

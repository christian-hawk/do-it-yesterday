import { AuthWrapperComponent } from './auth-wrapper.component';
import { Component, DestroyRef, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { PasswordModule } from 'primeng/password';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { RouterModule } from '@angular/router';
import { CheckboxModule } from 'primeng/checkbox';

import { Store } from '@ngrx/store';
import { AuthSelectors, AuthActions } from '@/app/+state/auth';
import { TokenStorageService } from '@/app/core/services';

@Component({
    selector: 'qc-login',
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
        CheckboxModule,
    ],
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    template: `
        <qc-auth-wrapper>
            <div class="flex justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <div class="mb-18">
                        <h1 class="text-2xl font-bold">Welcome back</h1>
                        <p class="opacity-50 mt-2">Please enter your details to sign in</p>
                    </div>

                    <form [formGroup]="loginForm" (ngSubmit)="onSubmit()">
                        <div class="my-4">
                            <input
                                id="email"
                                type="email"
                                pInputText
                                formControlName="email"
                                class="w-full"
                                placeholder="Enter your email"
                                pSize="large"
                                [ngClass]="{ 'ng-invalid ng-dirty': submitted && loginForm.controls.email.errors }"
                            />
                            <small
                                *ngIf="submitted && loginForm.controls.email.errors?.['required']"
                                class="text-rose-500 text-xs mt-1 block"
                            >
                                Email is required
                            </small>
                            <small
                                *ngIf="submitted && loginForm.controls.email.errors?.['email']"
                                class="text-rose-500 text-xs mt-1 block"
                            >
                                Please enter a valid email
                            </small>
                        </div>
                        <div class="my-4">
                            <p-password
                                id="password"
                                formControlName="password"
                                [feedback]="false"
                                [toggleMask]="true"
                                styleClass="w-full"
                                inputStyleClass="w-full"
                                placeholder="Enter your password"
                                size="large"
                                [ngClass]="{ 'ng-invalid ng-dirty': submitted && loginForm.controls.password.errors }"
                            />
                            <small
                                *ngIf="submitted && loginForm.controls.password.errors?.['required']"
                                class="text-rose-500 text-xs mt-1 block"
                            >
                                Password is required
                            </small>
                            <div class="grid grid-cols-2 mt-3 content-center">
                                <div class="flex content-center items-center">
                                    <div class="flex content-center items-center">
                                        <p-checkbox
                                            formControlName="rememberMe"
                                            [binary]="true"
                                            inputId="rememberMe"
                                            class="flex content-center items-center"
                                        />
                                        <label for="rememberMe" class="ml-2 cursor-pointer ">Remember me</label>
                                    </div>
                                </div>
                                <div class="flex content-start items-end justify-end">
                                    <a routerLink="/auth/remind-password" class="hover:underline text-xs opacity-50">
                                        Forgot password?
                                    </a>
                                </div>
                            </div>
                        </div>

                        <div class="my-12">
                            <div *ngIf="error$ | async as errorMessage" class="mb-4">
                                <p-message
                                    severity="error"
                                    size="large"
                                    icon="pi pi-exclamation-circle"
                                    [text]="errorMessage || 'Authentication failed'"
                                    styleClass="w-full place-items-center"
                                />
                            </div>
                            <p-button
                                type="submit"
                                label="Sign In"
                                icon="pi pi-lock"
                                [loading]="(isLoading$ | async) || false"
                                [disabled]="(isLoading$ | async) || false"
                                size="large"
                                styleClass="w-full"
                            />
                        </div>
                    </form>
                </div>
            </div>
        </qc-auth-wrapper>
    `,
})
export class LoginComponent implements OnInit, OnDestroy {
    readonly #formBuilder = inject(FormBuilder);
    readonly #store = inject(Store);
    readonly #destroyRef = inject(DestroyRef);
    readonly #tokenStorage = inject(TokenStorageService);
    #errorTimeoutId: ReturnType<typeof setTimeout> = setTimeout(() => {});

    public readonly loginForm: FormGroup = this.#formBuilder.group({
        email: ['', [Validators.required, Validators.email]],
        password: ['', Validators.required],
        rememberMe: [false],
    });
    public readonly isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);
    public readonly error$ = this.#store.select(AuthSelectors.selectAuthError);
    public submitted = false;

    ngOnInit(): void {
        this.error$.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe(() => {
            clearTimeout(this.#errorTimeoutId);
            this.#errorTimeoutId = setTimeout(() => {
                this.#store.dispatch(AuthActions.clearError());
                clearTimeout(this.#errorTimeoutId);
            }, 4000);
        });

        // Load remembered email if exists
        const rememberedEmail = this.#tokenStorage.getRememberedEmail();
        if (rememberedEmail) {
            this.loginForm.patchValue({
                email: rememberedEmail,
                rememberMe: true,
            });
        }

        this.#store.dispatch(AuthActions.clearChallenge());
    }

    onSubmit(): void {
        this.submitted = true;
        clearTimeout(this.#errorTimeoutId);

        if (this.loginForm.invalid) {
            return;
        }

        // Save or clear remembered email based on rememberMe checkbox
        const { email, rememberMe } = this.loginForm.value;
        if (rememberMe) {
            this.#tokenStorage.saveRememberedEmail(email);
        } else {
            this.#tokenStorage.clearRememberedEmail();
        }

        this.loginForm.markAsPristine();
        this.#store.dispatch(AuthActions.clearChallenge());
        this.#store.dispatch(AuthActions.login({ credentials: this.loginForm.value }));
    }

    ngOnDestroy(): void {
        clearTimeout(this.#errorTimeoutId);
    }
}

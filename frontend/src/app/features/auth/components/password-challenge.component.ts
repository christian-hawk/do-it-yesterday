import { AuthActions, AuthSelectors } from '@/app/+state/auth';
import { PasswordFormComponent } from '@/app/shared/components';
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { Store } from '@ngrx/store';
import { ChallengeReason } from '@qc/shared/enums';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';
import { AuthWrapperComponent } from './auth-wrapper.component';
import { ChallengeTimerComponent } from './challenge-timer.component';

@Component({
    selector: 'qc-password-challenge',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        CardModule,
        InputTextModule,
        PasswordModule,
        MessageModule,
        AuthWrapperComponent,
        PasswordFormComponent,
        ChallengeTimerComponent,
    ],
    template: `
        <qc-auth-wrapper viewName="reset-password">
            <div class="flex justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <form [formGroup]="passwordForm" (ngSubmit)="onSubmit()">
                        <div class="text-center mb-16">
                            <qc-challenge-timer />
                            <h1 class="text-2xl font-bold">
                                {{ isExpired ? 'Password Expired' : 'Password Expiring Soon' }}
                            </h1>
                            <p
                                class="mt-2"
                                [class.text-amber-500]="!passwordForm.dirty"
                                [class.opacity-50]="passwordForm.dirty"
                            >
                                {{
                                    isExpired
                                        ? 'Your password has expired and needs to be changed before you can continue.'
                                        : 'We recommend changing it now.'
                                }}
                            </p>
                        </div>

                        <div class="mb-4">
                            <qc-password-form formControlName="newPassword" [submitted]="submitted" />
                        </div>

                        <div class="mb-10">
                            <p-password
                                id="confirmPassword"
                                formControlName="confirmPassword"
                                [feedback]="false"
                                [toggleMask]="true"
                                styleClass="w-full"
                                inputStyleClass="w-full"
                                size="large"
                                placeholder="Confirm Password"
                            />
                            <div
                                *ngIf="submitted && passwordForm.get('confirmPassword')?.errors"
                                class="mt-1 text-rose-500 text-xs"
                            >
                                <div *ngIf="passwordForm.get('confirmPassword')?.errors?.['required']">
                                    Please confirm your password
                                </div>
                            </div>
                            <div
                                *ngIf="submitted && passwordForm.errors?.['passwordMismatch']"
                                class="mt-1 text-rose-500 text-xs"
                            >
                                Passwords do not match
                            </div>
                        </div>

                        <div *ngIf="error$ | async as errorMessage" class="mb-4">
                            <p-message
                                severity="error"
                                size="large"
                                icon="pi pi-exclamation-circle"
                                [text]="errorMessage || ''"
                                styleClass="w-full place-items-center"
                            />
                        </div>

                        <div class="flex flex-col gap-2">
                            <p-button
                                type="submit"
                                label="Change Password"
                                icon="pi pi-lock"
                                [loading]="(isLoading$ | async) || false"
                                size="large"
                                styleClass="w-full"
                            />
                            <p-button
                                *ngIf="!isExpired"
                                type="button"
                                label="Do it later"
                                styleClass="w-full p-button-outlined p-button-secondary"
                                (click)="skipPasswordChange()"
                                size="large"
                            />
                        </div>
                    </form>
                </div>
            </div>
        </qc-auth-wrapper>
    `,
})
export class PasswordChallengeComponent implements OnInit {
    readonly #store = inject(Store);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);
    readonly #destroyRef = inject(DestroyRef);
    readonly #hasChallenge$ = this.#store.select(AuthSelectors.selectHasChallenge);
    readonly #challengeInfo$ = this.#store.select(AuthSelectors.selectChallengeInfo);

    public readonly isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);
    public readonly error$ = this.#store.select(AuthSelectors.selectAuthError);
    public readonly passwordForm: FormGroup;

    public submitted = false;
    public isExpired = false;

    constructor() {
        this.passwordForm = this.#formBuilder.group(
            {
                newPassword: ['', Validators.required],
                confirmPassword: ['', [Validators.required]],
            },
            { validators: this.#passwordMatchValidator },
        );
    }

    ngOnInit(): void {
        this.#hasChallenge$.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe((hasChallenge) => {
            if (!hasChallenge) {
                this.#router.navigate(['/auth/login']);
            }
        });

        this.#challengeInfo$.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe((challengeInfo) => {
            this.isExpired = challengeInfo.reason === ChallengeReason.EXPIRED;
        });
    }

    #passwordMatchValidator(form: FormGroup) {
        const newPassword = form.get('newPassword')?.value;
        const confirmPassword = form.get('confirmPassword')?.value;

        return newPassword === confirmPassword ? null : { passwordMismatch: true };
    }

    onSubmit(): void {
        this.submitted = true;

        if (this.passwordForm.invalid) {
            return;
        }

        const { newPassword, confirmPassword } = this.passwordForm.value;

        this.#store.dispatch(
            AuthActions.changePassword({
                newPassword,
                confirmPassword,
            }),
        );
    }

    skipPasswordChange(): void {
        if (this.isExpired) {
            return;
        }

        this.#store.dispatch(AuthActions.skipPasswordChange());
    }
}

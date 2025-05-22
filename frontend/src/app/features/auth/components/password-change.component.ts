import { ChallengeTimerComponent } from '@/app/features/auth/components/challenge-timer.component';
import { Component, inject, OnInit, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { MessageModule } from 'primeng/message';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Store } from '@ngrx/store';
import { AuthSelectors, AuthActions } from '@/app/+state/auth';
import { AuthWrapperComponent } from './auth-wrapper.component';
import { ChallengeReason } from '@qc/shared/enums';
import { StrongPasswordCreationComponent } from '@/app/shared/components/password-input/strong-password-creation.component';

@Component({
    selector: 'app-password-change',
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
        StrongPasswordCreationComponent,
        ChallengeTimerComponent,
    ],
    template: `
        <app-auth-wrapper viewName="reset-password">
            <div class="flex justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <form [formGroup]="passwordForm" (ngSubmit)="onSubmit()">
                        <div class="text-center mb-16">
                            <app-challenge-timer />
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
                            <app-strong-password-creation
                                formControlName="newPassword"
                                [submitted]="submitted"
                            ></app-strong-password-creation>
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
                                class="mt-1 text-sm text-red-600"
                            >
                                <div *ngIf="passwordForm.get('confirmPassword')?.errors?.['required']">
                                    Please confirm your password
                                </div>
                            </div>
                            <div
                                *ngIf="submitted && passwordForm.errors?.['passwordMismatch']"
                                class="mt-1 text-sm text-red-600"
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
        </app-auth-wrapper>
    `,
})
export class PasswordChangeComponent implements OnInit {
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
            if (!challengeInfo) {
                this.#router.navigate(['/auth/login']);
                return;
            }
            if (challengeInfo.type !== 'PasswordChange') {
                this.#router.navigate(['/auth/login']);
                return;
            }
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

import { AuthWrapperComponent } from '@/app/features/auth/components/auth-wrapper.component';
import { ChallengeTimerComponent } from '@/app/features/auth/components/challenge-timer.component';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { InputOtpModule } from 'primeng/inputotp';

import { Store } from '@ngrx/store';
import { AuthSelectors, AuthActions } from '@/app/+state/auth';

@Component({
    selector: 'app-device-verify',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        InputTextModule,
        ButtonModule,
        CardModule,
        MessageModule,
        InputOtpModule,
        RouterModule,
        AuthWrapperComponent,
        ChallengeTimerComponent,
    ],
    template: `
        <app-auth-wrapper viewName="otp">
            <div class="flex justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <div class="mb-18 text-center">
                        <app-challenge-timer />
                        <h1 class="text-2xl font-bold">Verify New Device</h1>
                        <p class="text-amber-500 mt-2">We've detected a login from a new device</p>
                    </div>

                    <form [formGroup]="verifyForm" (ngSubmit)="onSubmit()">
                        <div class="mb-6">
                            <p class="opacity-50 mb-4">
                                For your security, we've sent a verification code to your email address. Please enter
                                that code below to verify this device.
                            </p>

                            <div class="flex justify-center mt-6 mb-18">
                                <p-inputOtp
                                    formControlName="code"
                                    [length]="8"
                                    [integerOnly]="true"
                                    size="large"
                                    (onChange)="onOtpChange($event)"
                                />
                            </div>
                            <small
                                *ngIf="submitted && verifyForm.controls.code.errors?.['required']"
                                class="text-rose-500 block mt-2 text-center"
                            >
                                Verification code is required
                            </small>
                        </div>

                        <div class="my-12">
                            <p-message
                                *ngIf="error$ | async"
                                severity="error"
                                size="large"
                                icon="pi pi-exclamation-circle"
                                [text]="(error$ | async) || ''"
                                styleClass="w-full place-items-center"
                            />

                            <p-button
                                type="submit"
                                label="Verify Device"
                                icon="pi pi-shield"
                                [loading]="(isLoading$ | async) || false"
                                size="large"
                                styleClass="w-full"
                            />
                        </div>

                        <div class="mt-15 text-center">
                            <a routerLink="/auth/login" class="hover:underline opacity-25 text-sm">Back to login</a>
                        </div>
                    </form>
                </div>
            </div>
        </app-auth-wrapper>
    `,
})
export class DeviceVerifyComponent implements OnInit {
    readonly #store = inject(Store);
    readonly #formBuilder = inject(FormBuilder);

    verifyForm: FormGroup;
    submitted = false;
    isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);
    error$ = this.#store.select(AuthSelectors.selectAuthError);

    constructor() {
        this.verifyForm = this.#formBuilder.group({
            code: ['', Validators.required],
        });
    }

    ngOnInit(): void {}

    onSubmit(): void {
        this.submitted = true;

        if (this.verifyForm.invalid) {
            return;
        }

        const code = this.verifyForm.get('code')?.value;
        console.log('Submitting device verification code:', code);
        this.#store.dispatch(
            AuthActions.verifyDevice({
                code,
            }),
        );
    }

    onOtpChange(event: any): void {
        const value = event.value;
        if (value && value.length === 8 && /^\d{8}$/.test(value)) {
            this.onSubmit();
        }
    }
}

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
    ],
    template: `
        <div class="flex justify-center items-center min-h-screen bg-gray-50">
            <div class="w-full max-w-md p-6">
                <div class="text-center mb-8">
                    <h1 class="text-3xl font-bold text-gray-800">Verify New Device</h1>
                    <p class="text-gray-600 mt-2">We've detected a login from a new device</p>
                </div>

                <form [formGroup]="verifyForm" (ngSubmit)="onSubmit()" class="bg-white shadow-md rounded-lg p-8">
                    <div class="mb-6">
                        <p class="text-gray-700 mb-4">
                            For your security, we've sent a verification code to your email address. Please enter that
                            code below to verify this device.
                        </p>

                        <label for="code" class="block text-sm font-medium text-gray-700 mb-4">Verification Code</label>
                        <div class="flex justify-center">
                            <p-inputOtp formControlName="code" [length]="8"></p-inputOtp>
                        </div>
                        <small
                            *ngIf="submitted && verifyForm.controls.code.errors?.['required']"
                            class="text-red-500 block mt-2 text-center"
                        >
                            Verification code is required
                        </small>
                    </div>

                    <p-message
                        *ngIf="error$ | async"
                        severity="error"
                        [text]="(error$ | async) || ''"
                        styleClass="w-full mb-4"
                    ></p-message>

                    <button
                        pButton
                        type="submit"
                        label="Verify Device"
                        icon="pi pi-shield"
                        class="w-full"
                        [loading]="(isLoading$ | async) || false"
                    ></button>

                    <div class="mt-6 text-center">
                        <a routerLink="/auth/login" class="text-blue-600 hover:text-blue-800 text-sm">Back to login</a>
                    </div>
                </form>
            </div>
        </div>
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
}

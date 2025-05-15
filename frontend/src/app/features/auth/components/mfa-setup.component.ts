import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { StepsModule } from 'primeng/steps';

import { Store } from '@ngrx/store';
import { AuthSelectors, AuthActions } from '@/app/+state/auth';
import { filter, take } from 'rxjs/operators';

// Shared MFA Components
import { 
    MfaMethodSelectorComponent, 
    TotpSetupComponent, 
    SmsSetupComponent, 
    OtpVerificationComponent 
} from '@/app/shared/components/mfa';
import { MfaType } from '@qc/shared/enums';
import { MfaSetupResponseDto } from '@qc/shared/dto';

@Component({
    selector: 'app-mfa-setup',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        ButtonModule,
        CardModule,
        MessageModule,
        StepsModule,
        RouterModule,
        // Shared MFA Components
        MfaMethodSelectorComponent,
        TotpSetupComponent,
        SmsSetupComponent,
        OtpVerificationComponent
    ],
    template: `
        <div class="flex justify-center items-center min-h-screen bg-gray-50">
            <div class="w-full max-w-md p-6">
                <div class="text-center mb-8">
                    <h1 class="text-3xl font-bold text-gray-800">Set Up Two-Factor Authentication</h1>
                    <p class="text-gray-600 mt-2">Enhance your account security</p>
                </div>

                <p-steps [model]="steps" [activeIndex]="currentStep" [readonly]="true" styleClass="mb-6"></p-steps>

                <div class="bg-white shadow-md rounded-lg">
                    <!-- Step 1: Choose Method -->
                    <app-mfa-method-selector
                        *ngIf="currentStep === 0"
                        (methodSelected)="selectMethod($event)"
                    ></app-mfa-method-selector>
                    
                    <!-- Step 2: Setup Method -->
                    <app-totp-setup
                        *ngIf="currentStep === 1 && mfaMethod === 'TOTP'"
                        [setupData]="totpSetupData"
                        [isLoading]="(isLoading$ | async) || false"
                        [error]="(error$ | async) || ''"
                        (continueToVerification)="goToStep(2)"
                        (tryAnotherMethod)="goToStep(0)"
                    ></app-totp-setup>

                    <app-sms-setup
                        *ngIf="currentStep === 1 && mfaMethod === 'SMS'"
                        [phoneForm]="phoneForm"
                        [phoneFormSubmitted]="phoneFormSubmitted"
                        [isLoading]="(isLoading$ | async) || false"
                        [error]="(error$ | async) || ''"
                        (onSendCode)="setupSms()"
                        (tryAnotherMethod)="goToStep(0)"
                    ></app-sms-setup>
                    
                    <!-- Step 3: Verify -->
                    <app-otp-verification
                        *ngIf="currentStep === 2"
                        [otpForm]="otpForm"
                        [otpFormSubmitted]="otpFormSubmitted"
                        [isLoading]="(isLoading$ | async) || false"
                        [error]="(error$ | async) || ''"
                        (onVerify)="verifyOtp()"
                    ></app-otp-verification>
                </div>
            </div>
        </div>
    `,
})
export class MfaSetupComponent implements OnInit {
    readonly #store = inject(Store);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);

    steps: MenuItem[] = [{ label: 'Choose Method' }, { label: 'Setup' }, { label: 'Verify' }];
    currentStep = 0;
    mfaMethod = '';
    
    totpSetupData: MfaSetupResponseDto | null = null;

    isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);
    error$ = this.#store.select(AuthSelectors.selectAuthError);
    hasChallenge$ = this.#store.select(AuthSelectors.selectHasChallenge);
    challengeInfo$ = this.#store.select(AuthSelectors.selectChallengeInfo);

    phoneForm: FormGroup;
    phoneFormSubmitted = false;

    otpForm: FormGroup;
    otpFormSubmitted = false;

    constructor() {
        this.phoneForm = this.#formBuilder.group({
            phone: ['', [Validators.required, Validators.pattern(/^\+[1-9]\d{1,14}$/)]],
        });

        this.otpForm = this.#formBuilder.group({
            code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
        });
    }

    ngOnInit(): void {
        this.hasChallenge$.subscribe((hasChallenge) => {
            if (!hasChallenge) {
                this.#router.navigate(['/auth/login']);
            }
        });

        this.challengeInfo$.subscribe((challengeInfo) => {
            if (!challengeInfo || (challengeInfo.type !== 'MFAConfig' && challengeInfo.type !== 'MFA')) {
                this.#router.navigate(['/auth/login']);
            }
        });

        // Subscribe to the store to get the TOTP data after initialization
        this.#store.select(AuthSelectors.selectTotpData).subscribe((data) => {
            if (data?.otpAuthUri && data?.secretKey) {
                // We create a partial MfaSetupResponseDto with the data from the store
                // The shared component treats it as potentially null, so this is safe
                this.totpSetupData = {
                    id: 'temp-id', // Temporary ID as the store doesn't provide one
                    methodType: MfaType.TOTP,
                    otpAuthUri: data.otpAuthUri,
                    secretKey: data.secretKey
                } as MfaSetupResponseDto;
            }
        });
    }

    selectMethod(method: string): void {
        this.mfaMethod = method;
        this.currentStep = 1;

        if (method === MfaType.TOTP) {
            this.setupTotp();
        }
    }

    setupTotp(): void {
        // Dispatch the action to get the TOTP data from the API
        this.#store.dispatch(
            AuthActions.initiateMfaSetup({
                mfaType: 'TOTP',
            }),
        );
    }

    setupSms(): void {
        this.phoneFormSubmitted = true;

        if (this.phoneForm.invalid) {
            return;
        }

        this.#store.dispatch(
            AuthActions.initiateMfaSetup({
                mfaType: 'SMS',
                identifier: this.phoneForm.get('phone')?.value,
            }),
        );

        this.#store
            .select(AuthSelectors.selectIsLoading)
            .pipe(
                filter((isLoading) => !isLoading),
                take(1),
            )
            .subscribe(() => {
                this.goToStep(2);
            });
    }

    verifyOtp(): void {
        this.otpFormSubmitted = true;

        if (this.otpForm.invalid) {
            return;
        }

        this.#store.dispatch(
            AuthActions.verifyMfaCode({
                code: this.otpForm.get('code')?.value,
            }),
        );
    }

    goToStep(step: number): void {
        this.currentStep = step;
    }
}

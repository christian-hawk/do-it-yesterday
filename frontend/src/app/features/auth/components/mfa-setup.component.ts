import { AuthActions, AuthSelectors } from '@/app/+state/auth';

import {
    MfaMethodSelectorComponent,
    OtpVerificationComponent,
    SmsSetupComponent,
    TotpSetupComponent,
} from '@/app/shared/components';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, ViewChild, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { Store } from '@ngrx/store';
import { MfaSetupResponseDto } from '@qc/shared/dto';
import { MfaType } from '@qc/shared/enums';
import { MenuItem, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { StepsModule } from 'primeng/steps';
import { Toast } from 'primeng/toast';
import { filter, take, map, finalize } from 'rxjs/operators';
import { AuthWrapperComponent } from './auth-wrapper.component';
import { ChallengeTimerComponent } from './challenge-timer.component';
import { Observable } from 'rxjs';
import { AuthChallengeService } from '@/app/core/services';

@Component({
    selector: 'qc-mfa-setup',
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
        MfaMethodSelectorComponent,
        TotpSetupComponent,
        SmsSetupComponent,
        OtpVerificationComponent,
        AuthWrapperComponent,
        ChallengeTimerComponent,
        Toast,
    ],
    providers: [MessageService],
    template: `
        <qc-auth-wrapper viewName="otp">
            <div class="flex justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <div class="mb-18 text-center">
                        <qc-challenge-timer />
                        <h1 class="text-2xl font-bold">Set Up Two-Factor Authentication</h1>
                        <p class="opacity-50 mt-2">Enhance your account security</p>
                    </div>
                    <p-steps [model]="steps" [activeIndex]="currentStep" [readonly]="true" styleClass="mb-12"></p-steps>
                    <qc-mfa-method-selector
                        *ngIf="currentStep === 0"
                        (methodSelected)="selectMethod($event)"
                    ></qc-mfa-method-selector>
                    <qc-totp-setup
                        *ngIf="currentStep === 1 && mfaMethod === 'TOTP'"
                        [setupData]="totpSetupData$ | async"
                        [isLoading]="(isLoading$ | async) || false"
                        [error]="(error$ | async) || ''"
                        (continueToVerification)="goToStep(2)"
                        (tryAnotherMethod)="goToStep(0)"
                    />
                    <qc-sms-setup
                        *ngIf="currentStep === 1 && mfaMethod === 'SMS'"
                        [phoneForm]="phoneForm"
                        [phoneFormSubmitted]="phoneFormSubmitted"
                        [isLoading]="(isLoading$ | async) || false"
                        [error]="(error$ | async) || ''"
                        (onSendCode)="setupSms()"
                        (tryAnotherMethod)="goToStep(0)"
                    />
                    <qc-otp-verification
                        #otpVerification
                        *ngIf="currentStep === 2"
                        [otpForm]="otpForm"
                        [otpFormSubmitted]="otpFormSubmitted"
                        [isLoading]="(isLoading$ | async) || false"
                        [error]="(error$ | async) || ''"
                        [showResend]="mfaMethod === 'SMS'"
                        (onVerify)="verifyOtp()"
                        (onResendCode)="resendCode()"
                    />
                </div>
            </div>
            <p-toast position="bottom-right"></p-toast>
        </qc-auth-wrapper>
    `,
})
export class MfaSetupComponent implements OnInit {
    readonly #store = inject(Store);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);
    readonly #authChallengeService = inject(AuthChallengeService);
    readonly #messageService = inject(MessageService);
    readonly #destroyRef = inject(DestroyRef);
    readonly #hasChallenge$ = this.#store.select(AuthSelectors.selectHasChallenge);
    readonly #challengeInfo$ = this.#store.select(AuthSelectors.selectChallengeInfo);

    @ViewChild('otpVerification') otpVerificationRef?: OtpVerificationComponent;

    public readonly steps: MenuItem[] = [{ label: 'Method' }, { label: 'Setup' }, { label: 'Verify' }];
    public readonly isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);
    public readonly error$ = this.#store.select(AuthSelectors.selectAuthError);
    public readonly totpSetupData$: Observable<MfaSetupResponseDto | null>;
    public readonly phoneForm: FormGroup;
    public readonly otpForm: FormGroup;

    public currentStep = 0;
    public mfaMethod = '';
    public otpFormSubmitted = false;
    public phoneFormSubmitted = false;

    constructor() {
        this.phoneForm = this.#formBuilder.group({
            phone: ['', [Validators.required]],
        });

        this.otpForm = this.#formBuilder.group({
            code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
        });

        this.totpSetupData$ = this.#store.select(AuthSelectors.selectTotpData).pipe(
            map((data) => {
                if (data?.otpAuthUri && data?.secretKey) {
                    const setupData = {
                        id: 'temp-id',
                        methodType: MfaType.TOTP,
                        otpAuthUri: data.otpAuthUri,
                        secretKey: data.secretKey,
                    } as MfaSetupResponseDto;
                    return setupData;
                } else {
                    return null;
                }
            }),
        );
    }

    ngOnInit(): void {
        this.#hasChallenge$.subscribe((hasChallenge) => {
            if (!hasChallenge) {
                this.#router.navigate(['/auth/login']);
            }
        });

        this.#challengeInfo$.subscribe((challengeInfo) => {
            if (!challengeInfo || (challengeInfo.type !== 'MFAConfig' && challengeInfo.type !== 'MFA')) {
                this.#router.navigate(['/auth/login']);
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
                identifier: this.phoneForm.get('phone')?.value.e164Number,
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

    resendCode(): void {
        this.#authChallengeService
            .resendOtp()
            .pipe(
                finalize(() => {
                    // Finalize is called whether success or error
                }),
                takeUntilDestroyed(this.#destroyRef),
            )
            .subscribe({
                next: ({ data: { authChallengeToken } }) => {
                    this.#messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'New verification code sent!',
                    });
                    this.#store.dispatch(AuthActions.updateAuthChallengeToken({ authChallengeToken }));
                    this.otpVerificationRef?.onResendSuccess();
                },
                error: (error) => {
                    console.error('Error resending OTP:', error);
                    this.otpVerificationRef?.onResendError();
                    this.#messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: error.error?.message || 'Could not resend code. Please wait before trying again.',
                    });
                },
            });
    }
}

import { AuthWrapperComponent } from '@/app/features/auth/components/auth-wrapper.component';
import { ChallengeTimerComponent } from '@/app/features/auth/components/challenge-timer.component';
import { Component, inject, OnInit, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { InputOtpModule } from 'primeng/inputotp';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DialogModule } from 'primeng/dialog';
import { ListboxModule } from 'primeng/listbox';

import { Store } from '@ngrx/store';
import { AuthSelectors, AuthActions } from '@/app/+state/auth';
import { MfaService } from '@/app/core/services/mfa-service';
import { AuthChallengeService } from '@/app/core/services/auth-challenge.service';
import { MfaMethodResponseDto } from '@qc/shared/dto';
import { finalize } from 'rxjs/operators';
import { MfaType } from '@qc/shared/enums';
import { OtpVerificationComponent } from '@/app/shared/components/mfa/otp-verification.component';
import { interval, Subscription } from 'rxjs';

@Component({
    selector: 'app-mfa-verify',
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
        RouterLink,
        DialogModule,
        ListboxModule,
        AuthWrapperComponent,
        ChallengeTimerComponent,
        OtpVerificationComponent,
    ],
    template: `
        <app-auth-wrapper viewName="otp">
            <div class="flex justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <div *ngIf="!showMfaMethodSelector">
                        <div class="text-center mb-18">
                            <app-challenge-timer />
                            <h1 class="text-2xl font-bold">Two-Factor Authentication</h1>
                            <p class="opacity-50 mt-2">{{ otpMethodDescription }}</p>
                        </div>

                        <app-otp-verification
                            [otpForm]="otpForm"
                            [otpFormSubmitted]="submitted"
                            [isLoading]="(isLoading$ | async) || false"
                            [error]="(error$ | async) || ''"
                            [phoneNumber]="phoneNumber"
                            (onVerify)="onSubmit()"
                        ></app-otp-verification>

<!--                        <div *ngIf="isSmsMethod && phoneNumber" class="mt-4 text-center">-->
<!--                            <a -->
<!--                                href="javascript:void(0)" -->
<!--                                [class.opacity-50]="canResendOtp === false"-->
<!--                                [class.cursor-not-allowed]="canResendOtp === false"-->
<!--                                [class.hover:underline]="canResendOtp"-->
<!--                                (click)="canResendOtp && resendOtp()" -->
<!--                                class="text-sm"-->
<!--                            >-->
<!--                                {{ canResendOtp ? 'Resend code' : 'Resend code (' + resendCountdown + 's)' }}-->
<!--                            </a>-->
<!--                        </div>-->

                        <div *ngIf="availableMfaMethods && availableMfaMethods.length > 1" class="mt-15 text-center">
                            <a href="javascript:void(0)" (click)="showMethodSelector()" class="hover:underline text-sm">
                                Use other method
                            </a>
                        </div>

                        <div class="mt-15 text-center">
                            <a routerLink="/auth/login" class="hover:underline opacity-25 text-sm">Back to login</a>
                        </div>
                    </div>

                    <div *ngIf="showMfaMethodSelector">
                        <div class="mb-18 text-center">
                            <h1 class="text-2xl font-bold">Choose Authentication Method</h1>
                            <p class="opacity-50 mt-2">Select an authentication method from the list below</p>
                        </div>

                        <div class="mb-6">
                            <p-listbox
                                [options]="availableMfaMethods"
                                [(ngModel)]="selectedMfaMethod"
                                optionLabel="name"
                                styleClass="w-full"
                                [disabled]="changingMethod"
                            >
                                <ng-template let-method pTemplate="item">
                                    <div class="flex align-items-center gap-2">
                                        <i
                                            [class]="method.type === 'TOTP' ? 'pi pi-mobile' : 'pi pi-comment'"
                                            class="mr-2"
                                        ></i>
                                        <div>
                                            <div>{{ method.name }}</div>
                                            <div class="text-sm text-gray-600">
                                                {{
                                                    method.type === 'TOTP'
                                                        ? 'Authenticator App'
                                                        : method.type === 'SMS'
                                                          ? 'SMS to ' + method.identifier
                                                          : method.type
                                                }}
                                            </div>
                                        </div>
                                    </div>
                                </ng-template>
                            </p-listbox>
                        </div>

                        <p-message
                            *ngIf="error$ | async"
                            severity="error"
                            size="large"
                            icon="pi pi-exclamation-circle"
                            [text]="(error$ | async) || ''"
                            styleClass="w-full mb-4 w-full place-items-center"
                        />

                        <div>
                            <p-button
                                type="button"
                                label="Continue"
                                class="flex-1"
                                [loading]="changingMethod"
                                [disabled]="!selectedMfaMethod"
                                (click)="changeMfaMethod()"
                                styleClass="w-full mb-2"
                                size="large"
                            />
                            <p-button
                                type="button"
                                label="Cancel"
                                class="p-button-outlined"
                                [disabled]="changingMethod"
                                (click)="cancelMethodChange()"
                                styleClass="w-full"
                                severity="secondary"
                                size="large"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </app-auth-wrapper>
    `,
})
export class MfaVerifyComponent implements OnInit {
    readonly #store = inject(Store);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);
    readonly #destroyRef = inject(DestroyRef);
    readonly #mfaService = inject(MfaService);
    readonly #authChallengeService = inject(AuthChallengeService);

    otpForm: FormGroup;
    submitted = false;
    otpMethodDescription = 'Enter the verification code from your authenticator app.';
    availableMfaMethods: MfaMethodResponseDto[] = [];
    selectedMfaMethod: MfaMethodResponseDto | null = null;
    showMfaMethodSelector = false;
    changingMethod = false;
    loadingMethods = false;
    phoneNumber: string | null = null;
    isSmsMethod = false;

    // OTP resend functionality
    canResendOtp = false;
    resendCountdown = 60;
    resendingOtp = false;
    private resendTimerSubscription?: Subscription;

    isLoading$ = this.#store.select(AuthSelectors.selectIsLoading);
    error$ = this.#store.select(AuthSelectors.selectAuthError);
    hasChallenge$ = this.#store.select(AuthSelectors.selectHasChallenge);
    challengeInfo$ = this.#store.select(AuthSelectors.selectChallengeInfo);

    constructor() {
        this.otpForm = this.#formBuilder.group({
            code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
        });
    }

    ngOnInit(): void {
        this.hasChallenge$.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe((hasChallenge) => {
            if (!hasChallenge) {
                console.log('MFA Verify: No challenge token, redirecting to login');
                this.#router.navigate(['/auth/login']);
            } else {
                this.loadMfaMethods();
            }
        });

        this.challengeInfo$.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe((challengeInfo) => {
            console.log('MFA Verify: Challenge info', challengeInfo);

            if (!challengeInfo || challengeInfo.type !== 'MFA') {
                console.log('MFA Verify: Not an MFA challenge');
                return;
            }

            this.isSmsMethod = challengeInfo.delivery === 'SMS';

            if (this.isSmsMethod) {
                this.otpMethodDescription = 'Enter the verification code sent to your phone.';
                this.#store
                    .select((state) => state['auth']?.challenge?.details?.phoneNumber)
                    .pipe(takeUntilDestroyed(this.#destroyRef))
                    .subscribe((phoneNumber) => {
                        this.phoneNumber = phoneNumber || null;
                    });
                
                // Start the resend OTP timer
                this.startResendTimer();
            } else if (challengeInfo.delivery === 'Email') {
                this.otpMethodDescription = 'Enter the verification code sent to your email.';
                this.phoneNumber = null;
                this.stopResendTimer();
            } else {
                this.otpMethodDescription = 'Enter the verification code from your authenticator app.';
                this.phoneNumber = null;
                this.stopResendTimer();
            }
        });
    }

    loadMfaMethods(): void {
        this.loadingMethods = true;
        this.#mfaService
            .getMfaMethods()
            .pipe(
                finalize(() => (this.loadingMethods = false)),
                takeUntilDestroyed(this.#destroyRef),
            )
            .subscribe({
                next: (methods) => {
                    console.log('MFA methods:', methods);
                    this.availableMfaMethods = methods;
                },
                error: (error) => {
                    console.error('Error fetching MFA methods:', error);
                },
            });
    }

    showMethodSelector(): void {
        this.showMfaMethodSelector = true;
        this.#store.dispatch(AuthActions.clearError());
    }

    cancelMethodChange(): void {
        this.showMfaMethodSelector = false;
        this.selectedMfaMethod = null;
    }

    changeMfaMethod(): void {
        if (!this.selectedMfaMethod) return;

        this.changingMethod = true;
        this.#store.dispatch(
            AuthActions.changeMfaMethod({
                mfaMethodId: this.selectedMfaMethod.id,
            }),
        );

        this.#store
            .select(AuthSelectors.selectIsLoading)
            .pipe(takeUntilDestroyed(this.#destroyRef))
            .subscribe((isLoading) => {
                if (!isLoading && this.changingMethod) {
                    this.changingMethod = false;
                    this.showMfaMethodSelector = false;
                    this.selectedMfaMethod = null;
                    this.otpForm.reset();
                    
                    // Reset the resend timer if the method was changed to SMS
                    if (this.isSmsMethod) {
                        this.startResendTimer();
                    }
                }
            });
    }

    onSubmit(): void {
        this.submitted = true;

        if (this.otpForm.invalid) {
            return;
        }

        const code = this.otpForm.get('code')?.value;
        console.log('MFA Verify: Submitting verification code:', code);

        this.#store.dispatch(
            AuthActions.verifyMfaCode({
                code,
            }),
        );
    }

    startResendTimer(): void {
        this.stopResendTimer();
        this.canResendOtp = false;
        this.resendCountdown = 60;
        
        this.resendTimerSubscription = interval(1000)
            .pipe(takeUntilDestroyed(this.#destroyRef))
            .subscribe(() => {
                this.resendCountdown--;
                if (this.resendCountdown <= 0) {
                    this.canResendOtp = true;
                    this.stopResendTimer();
                }
            });
    }

    stopResendTimer(): void {
        if (this.resendTimerSubscription) {
            this.resendTimerSubscription.unsubscribe();
            this.resendTimerSubscription = undefined;
        }
    }

    resendOtp(): void {
        if (!this.canResendOtp || this.resendingOtp) {
            return;
        }

        this.resendingOtp = true;
        this.#authChallengeService.resendOtp()
            .pipe(
                finalize(() => {
                    this.resendingOtp = false;
                    this.startResendTimer();
                }),
                takeUntilDestroyed(this.#destroyRef)
            )
            .subscribe({
                next: (response) => {
                    console.log('OTP resent successfully:', response);
                    this.otpForm.reset();
                    this.submitted = false;
                },
                error: (error) => {
                    console.error('Error resending OTP:', error);
                }
            });
    }
}

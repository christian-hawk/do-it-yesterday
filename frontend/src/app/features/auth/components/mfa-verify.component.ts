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
import { MfaMethodResponseDto } from '@qc/shared/dto';
import { finalize } from 'rxjs/operators';
import { MfaType } from '@qc/shared/enums';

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
    ],
    template: `
        <div class="flex justify-center items-center min-h-screen bg-gray-50">
            <div class="w-full max-w-md p-6">
                <div class="text-center mb-8">
                    <h1 class="text-3xl font-bold text-gray-800">Two-Factor Authentication</h1>
                    <p class="text-gray-600 mt-2">Please enter the verification code</p>
                </div>

                <form *ngIf="!showMfaMethodSelector" [formGroup]="otpForm" (ngSubmit)="onSubmit()" class="bg-white shadow-md rounded-lg p-8">
                    <div class="mb-6">
                        <label for="otp" class="block text-sm font-medium text-gray-700 mb-4">Verification Code</label>
                        <div class="flex justify-center">
                            <p-inputOtp formControlName="code" [length]="6" [integerOnly]="true"></p-inputOtp>
                        </div>
                        <small
                            *ngIf="submitted && otpForm.controls.code.errors?.['required']"
                            class="text-red-500 block mt-2 text-center"
                        >
                            Verification code is required
                        </small>
                        <small
                            *ngIf="submitted && otpForm.controls.code.errors?.['pattern']"
                            class="text-red-500 block mt-2 text-center"
                        >
                            Please enter a valid code
                        </small>
                    </div>

                    <p class="text-gray-600 text-sm mb-6 text-center">
                        {{ otpMethodDescription }}
                    </p>

                    <p-message
                        *ngIf="error$ | async"
                        severity="error"
                        [text]="(error$ | async) || ''"
                        styleClass="w-full mb-4"
                    ></p-message>

                    <button
                        pButton
                        type="submit"
                        label="Verify"
                        class="w-full"
                        [loading]="(isLoading$ | async) || false"
                    ></button>

                    <div *ngIf="availableMfaMethods && availableMfaMethods.length > 1" class="mt-6 text-center">
                        <a href="javascript:void(0)" (click)="showMethodSelector()" class="text-blue-600 hover:text-blue-800 text-sm">
                            Use other method
                        </a>
                    </div>

                    <div class="mt-6 text-center">
                        <a routerLink="/auth/login" class="text-blue-600 hover:text-blue-800 text-sm">Back to login</a>
                    </div>
                </form>

                <div *ngIf="showMfaMethodSelector" class="bg-white shadow-md rounded-lg p-8">
                    <h2 class="text-xl font-semibold text-gray-800 mb-4">Choose Authentication Method</h2>
                    <p class="text-gray-600 text-sm mb-6">Select an authentication method from the list below</p>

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
                                            {{ method.type === 'TOTP' ? 'Authenticator App' : (method.type === 'SMS' ? 'SMS to ' + method.identifier : method.type) }}
                                        </div>
                                    </div>
                                </div>
                            </ng-template>
                        </p-listbox>
                    </div>

                    <p-message
                        *ngIf="error$ | async"
                        severity="error"
                        [text]="(error$ | async) || ''"
                        styleClass="w-full mb-4"
                    ></p-message>

                    <div class="flex gap-2">
                        <button
                            pButton
                            type="button"
                            label="Continue"
                            class="flex-1"
                            [loading]="changingMethod"
                            [disabled]="!selectedMfaMethod"
                            (click)="changeMfaMethod()"
                        ></button>
                        <button
                            pButton
                            type="button"
                            label="Cancel"
                            class="p-button-outlined"
                            [disabled]="changingMethod"
                            (click)="cancelMethodChange()"
                        ></button>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class MfaVerifyComponent implements OnInit {
    readonly #store = inject(Store);
    readonly #router = inject(Router);
    readonly #formBuilder = inject(FormBuilder);
    readonly #destroyRef = inject(DestroyRef);
    readonly #mfaService = inject(MfaService);

    otpForm: FormGroup;
    submitted = false;
    otpMethodDescription = 'Enter the verification code from your authenticator app.';
    availableMfaMethods: MfaMethodResponseDto[] = [];
    selectedMfaMethod: MfaMethodResponseDto | null = null;
    showMfaMethodSelector = false;
    changingMethod = false;
    loadingMethods = false;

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

            if (challengeInfo.delivery === 'SMS') {
                this.otpMethodDescription = 'Enter the verification code sent to your phone.';
            } else if (challengeInfo.delivery === 'Email') {
                this.otpMethodDescription = 'Enter the verification code sent to your email.';
            } else {
                this.otpMethodDescription = 'Enter the verification code from your authenticator app.';
            }
        });
    }

    loadMfaMethods(): void {
        this.loadingMethods = true;
        this.#mfaService.getMfaMethods()
            .pipe(
                finalize(() => this.loadingMethods = false),
                takeUntilDestroyed(this.#destroyRef)
            )
            .subscribe({
                next: (methods) => {
                    console.log('MFA methods:', methods);
                    this.availableMfaMethods = methods;
                },
                error: (error) => {
                    console.error('Error fetching MFA methods:', error);
                }
            });
    }

    showMethodSelector(): void {
        this.showMfaMethodSelector = true;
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
            })
        );

        // Listen for the success action to reset the UI
        this.#store.select(AuthSelectors.selectIsLoading)
            .pipe(takeUntilDestroyed(this.#destroyRef))
            .subscribe(isLoading => {
                if (!isLoading && this.changingMethod) {
                    this.changingMethod = false;
                    this.showMfaMethodSelector = false;
                    this.selectedMfaMethod = null;
                    this.otpForm.reset();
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
}
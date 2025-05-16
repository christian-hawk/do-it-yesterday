import { AuthWrapperComponent } from '@/app/features/auth/components/auth-wrapper.component';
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
        AuthWrapperComponent,
    ],
    template: `
        <app-auth-wrapper viewName="otp">
            <div class="flex justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <form *ngIf="!showMfaMethodSelector" [formGroup]="otpForm" (ngSubmit)="onSubmit()">
                        <div class="text-center mb-18">
                            <h1 class="text-2xl font-bold">Two-Factor Authentication</h1>
                            <p class="opacity-50 mt-2">{{ otpMethodDescription }}</p>
                            <p *ngIf="phoneNumber" class="opacity-70 mt-1 text-sm">Code sent to: {{ phoneNumber }}</p>
                        </div>
                        <div class="mb-18">
                            <div class="flex justify-center">
                                <p-inputOtp
                                    formControlName="code"
                                    [length]="6"
                                    [integerOnly]="true"
                                    size="large"
                                    (onChange)="onOtpChange($event)"
                                />
                            </div>
                            <small
                                *ngIf="submitted && otpForm.controls.code.errors?.['required']"
                                class="text-rose-500 block mt-2 text-center"
                            >
                                Verification code is required
                            </small>
                            <small
                                *ngIf="submitted && otpForm.controls.code.errors?.['pattern']"
                                class="text-rose-500 block mt-2 text-center"
                            >
                                Please enter a valid code
                            </small>
                        </div>

                        <div class="my-12">
                            <div *ngIf="error$ | async as errorMessage" class="mb-4">
                                <p-message
                                    severity="error"
                                    size="large"
                                    icon="pi pi-exclamation-circle"
                                    [text]="errorMessage || ''"
                                    styleClass="w-full place-items-center"
                                />
                            </div>
                            <p-button
                                type="submit"
                                label="Verify"
                                icon="pi pi-check"
                                [loading]="(isLoading$ | async) || false"
                                size="large"
                                styleClass="w-full"
                            />
                        </div>

                        <div *ngIf="availableMfaMethods && availableMfaMethods.length > 1" class="mt-15 text-center">
                            <a href="javascript:void(0)" (click)="showMethodSelector()" class="hover:underline text-sm">
                                Use other method
                            </a>
                        </div>

                        <div class="mt-3 text-center">
                            <a routerLink="/auth/login" class="hover:underline text-sm opacity-25">Back to login</a>
                        </div>
                    </form>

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

    otpForm: FormGroup;
    submitted = false;
    otpMethodDescription = 'Enter the verification code from your authenticator app.';
    availableMfaMethods: MfaMethodResponseDto[] = [];
    selectedMfaMethod: MfaMethodResponseDto | null = null;
    showMfaMethodSelector = false;
    changingMethod = false;
    loadingMethods = false;
    phoneNumber: string | null = null;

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
                this.#store.select(state => state['auth']?.challenge?.details?.phoneNumber)
                    .pipe(takeUntilDestroyed(this.#destroyRef))
                    .subscribe(phoneNumber => {
                        this.phoneNumber = phoneNumber || null;
                    });
            } else if (challengeInfo.delivery === 'Email') {
                this.otpMethodDescription = 'Enter the verification code sent to your email.';
                this.phoneNumber = null;
            } else {
                this.otpMethodDescription = 'Enter the verification code from your authenticator app.';
                this.phoneNumber = null;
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

    onOtpChange(event: any): void {
        const value = event.value;
        if (value && value.length === 6 && /^\d{6}$/.test(value)) {
            this.onSubmit();
        }
    }
}

import { AuthWrapperComponent } from '@/app/features/auth/components/auth-wrapper.component';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { UserService } from '@/app/core/services';

@Component({
    selector: 'app-verify-email',
    standalone: true,
    imports: [CommonModule, ButtonModule, CardModule, ProgressSpinnerModule, RouterModule, AuthWrapperComponent],
    template: `
        <app-auth-wrapper viewName="register">
            <div class="flex text-center justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <div class="mb-18">
                        <ng-container *ngIf="verifying">
                            <p-progressSpinner styleClass="w-16 h-16 mb-4"></p-progressSpinner>
                            <h1 class="text-2xl font-bold">Verifying Your Email</h1>
                            <p class="opacity-50 mt-2">Please wait while we verify your email address...</p>
                        </ng-container>
                        <ng-container *ngIf="verificationSuccess">
                            <div class="text-lime-500 mb-6">
                                <i class="pi pi-check-circle" style="font-size: 2.5rem"></i>
                            </div>
                            <h1 class="text-2xl font-bold">Email Verified!</h1>
                            <p class="opacity-50 mt-2">
                                Your email has been successfully verified. You can now log in to your account.
                            </p>
                            <p-button
                                type="button"
                                label="Go to Login"
                                icon="pi pi-sign-in"
                                routerLink="/auth/login"
                                styleClass="w-full mt-12"
                                size="large"
                            />
                        </ng-container>
                        <ng-container *ngIf="verificationError">
                            <div class="text-rose-500 mb-6">
                                <i class="pi pi-times-circle" style="font-size: 2.5rem"></i>
                            </div>
                            <h1 class="text-2xl font-bold">Verification Failed</h1>
                            <p class="opacity-50 mt-2">
                                {{ errorMessage }}
                            </p>
                            <p-button
                                type="button"
                                label="Go to Login"
                                icon="pi pi-sign-in"
                                routerLink="/auth/login"
                                styleClass="w-full mt-12"
                                size="large"
                            />
                        </ng-container>
                    </div>
                </div>
            </div>
        </app-auth-wrapper>
    `,
})
export class VerifyEmailComponent implements OnInit {
    readonly #userService = inject(UserService);
    readonly #route = inject(ActivatedRoute);

    verifying = true;
    verificationSuccess = false;
    verificationError = false;
    errorMessage = 'The verification link is invalid or has expired. Please request a new verification email.';

    ngOnInit(): void {
        const token = this.#route.snapshot.paramMap.get('token');

        if (!token) {
            this.verifying = false;
            this.verificationError = true;
            return;
        }

        this.#userService.verifyEmail(token).subscribe({
            next: () => {
                this.verifying = false;
                this.verificationSuccess = true;
            },
            error: (error) => {
                this.verifying = false;
                this.verificationError = true;

                if (error.status === 400) {
                    this.errorMessage =
                        'The verification link is invalid or has expired. Please request a new verification email.';
                } else {
                    this.errorMessage = 'An error occurred during verification. Please try again.';
                }
            },
        });
    }
}

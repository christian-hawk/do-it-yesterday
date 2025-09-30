import { UserService } from '@/app/core/services';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { AuthWrapperComponent } from './auth-wrapper.component';

@Component({
    selector: 'qc-verify-email',
    standalone: true,
    imports: [CommonModule, ButtonModule, CardModule, ProgressSpinnerModule, RouterModule, AuthWrapperComponent],
    template: `
        <qc-auth-wrapper viewName="register">
            <div class="flex text-center justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <div class="mb-18">
                        <ng-container *ngIf="isLoading">
                            <p-progressSpinner strokeWidth="4" [style]="{ width: '64px', height: '64px' }" />
                            <h1 class="text-2xl font-bold mt-5">Verifying Your Email</h1>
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
                        <ng-container *ngIf="errorMessage">
                            <div class="text-rose-500 mb-6" *ngIf="!errorMessage.includes('already been verified')">
                                <i class="pi pi-times-circle" style="font-size: 3.5rem"></i>
                            </div>
                            <div class="text-amber-500 mb-6" *ngIf="errorMessage.includes('already been verified')">
                                <i class="pi pi-check-circle" style="font-size: 3.5rem"></i>
                            </div>
                            <h1 class="text-2xl font-bold" *ngIf="!errorMessage.includes('already been verified')">Verification Failed</h1>
                            <h1 class="text-2xl font-bold" *ngIf="errorMessage.includes('already been verified')">Already Verified</h1>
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
        </qc-auth-wrapper>
    `,
})
export class VerifyEmailComponent implements OnInit {
    readonly #userService = inject(UserService);
    readonly #route = inject(ActivatedRoute);

    public isLoading = true;
    public verificationSuccess = false;
    public errorMessage: string | null = null;

    ngOnInit(): void {
        const token = this.#route.snapshot.paramMap.get('token');
        if (!token) {
            this.isLoading = false;
            this.errorMessage =
                'The verification link is invalid or has expired. Please request a new verification email.';
            return;
        }
        this.#userService.verifyEmail(token).subscribe({
            next: () => {
                this.isLoading = false;
                this.verificationSuccess = true;
            },
            error: (error) => {
                this.isLoading = false;
                if (error.status === 400) {
                    // Check the specific error message from the backend
                    const errorMessage = error.error?.message || error.message || '';
                    
                    if (errorMessage.includes('already been verified')) {
                        this.errorMessage = 'This email address has already been verified. You can now log in to your account.';
                    } else if (errorMessage.includes('already been used')) {
                        this.errorMessage = 'This verification link has already been used. Please request a new verification email.';
                    } else {
                        this.errorMessage = 'The verification link is invalid or has expired. Please request a new verification email.';
                    }
                } else {
                    this.errorMessage = 'An error occurred during verification. Please try again.';
                }
            },
        });
    }
}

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
    imports: [CommonModule, ButtonModule, CardModule, ProgressSpinnerModule, RouterModule],
    template: `
        <div class="flex justify-center items-center min-h-screen bg-gray-50">
            <div class="w-full max-w-md p-6">
                <div *ngIf="verifying" class="bg-white shadow-md rounded-lg p-8 text-center">
                    <p-progressSpinner styleClass="w-16 h-16 mb-4"></p-progressSpinner>
                    <h2 class="text-2xl font-bold text-gray-800 mb-4">Verifying Your Email</h2>
                    <p class="text-gray-600">Please wait while we verify your email address...</p>
                </div>

                <div *ngIf="verificationSuccess" class="bg-white shadow-md rounded-lg p-8 text-center">
                    <div class="text-green-500 text-5xl mb-4">
                        <i class="pi pi-check-circle"></i>
                    </div>
                    <h2 class="text-2xl font-bold text-gray-800 mb-4">Email Verified!</h2>
                    <p class="text-gray-600 mb-6">
                        Your email has been successfully verified. You can now log in to your account.
                    </p>
                    <button
                        pButton
                        type="button"
                        label="Go to Login"
                        icon="pi pi-sign-in"
                        routerLink="/auth/login"
                    ></button>
                </div>

                <div *ngIf="verificationError" class="bg-white shadow-md rounded-lg p-8 text-center">
                    <div class="text-red-500 text-5xl mb-4">
                        <i class="pi pi-times-circle"></i>
                    </div>
                    <h2 class="text-2xl font-bold text-gray-800 mb-4">Verification Failed</h2>
                    <p class="text-gray-600 mb-6">
                        {{ errorMessage }}
                    </p>
                    <button
                        pButton
                        type="button"
                        label="Back to Login"
                        icon="pi pi-sign-in"
                        routerLink="/auth/login"
                    ></button>
                </div>
            </div>
        </div>
    `,
})
export class VerifyEmailComponent implements OnInit {
    readonly #userService = inject(UserService);
    readonly #route = inject(ActivatedRoute);
    readonly #router = inject(Router);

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

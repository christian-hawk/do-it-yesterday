import { AuthWrapperComponent } from '@/app/features/auth/components/auth-wrapper.component';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';

import { AuthActions } from '@/app/+state/auth';
import { ProgressSpinner } from 'primeng/progressspinner';
import { AuthService } from '../../../core/services/auth.service';
import { StrongPasswordCreationComponent } from '@/app/shared/components/password-input/strong-password-creation.component';

@Component({
    selector: 'app-reset-password',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        InputTextModule,
        ButtonModule,
        CardModule,
        MessageModule,
        RouterModule,
        StrongPasswordCreationComponent,
        AuthWrapperComponent,
        ProgressSpinner,
    ],
    template: `
        <app-auth-wrapper viewName="register">
            <div class="flex justify-center items-center h-full">
                <div class="w-full max-w-lg p-6">
                    <ng-container *ngIf="isLoading">
                        <p-progressSpinner strokeWidth="4" [style]="{ width: '64px', height: '64px'}" />
                        <h1 class="text-2xl font-bold mt-5">Verifying Your Request</h1>
                        <p class="opacity-50 mt-2">Please wait while we verify your password reset request...</p>
                    </ng-container>
                    <ng-container *ngIf="errorMessage">
                        <div class="text-rose-500 mb-6">
                            <i class="pi pi-times-circle" style="font-size: 3.5rem"></i>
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
        </app-auth-wrapper>
    `,
})
export class ResetPasswordComponent implements OnInit {
    readonly #authService = inject(AuthService);
    readonly #route = inject(ActivatedRoute);
    readonly #router = inject(Router);
    readonly #store = inject(Store);

    public token = '';
    public isLoading = true;
    public errorMessage: string | null = '';

    ngOnInit(): void {
        this.token = this.#route.snapshot.paramMap.get('token') || '';

        if (!this.token) {
            this.#router.navigate(['/auth/login']);
        }

        this.#authService.resetPassword({ token: this.token }).subscribe({
            next: (response) => {
                this.isLoading = false;
                this.#store.dispatch(AuthActions.initiateChallengeVerification({ ...response.data }));
            },
            error: (error) => {
                this.isLoading = false;

                if (error.status === 400) {
                    this.errorMessage = 'Invalid or expired token. Please request a new password reset.';
                } else {
                    this.errorMessage = 'An error occurred. Please try again.';
                }
            },
        });
    }
}

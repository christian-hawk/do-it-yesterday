import { AuthSelectors } from '@/app/+state/auth';
import { AuthService } from '@/app/core/services';
import { PasswordFormComponent } from '@/app/shared/components';
import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ToastModule } from 'primeng/toast';
import { finalize } from 'rxjs/operators';

@Component({
    selector: 'qc-password-change',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        CardModule,
        InputTextModule,
        PasswordModule,
        ToastModule,
        PasswordFormComponent,
    ],
    providers: [MessageService],
    template: `
        <div class="flex justify-between items-center mb-6">
            <h2 class="text-2xl font-bold text-gray-900">Change Password</h2>
        </div>
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 max-w-1/2">
                <form [formGroup]="passwordForm" (ngSubmit)="onSubmit()" class="space-y-6">
                    <div class="space-y-4">
                        <div>
                            <label for="currentPassword" class="block text-sm font-medium text-gray-700 mb-1">
                                Current Password
                            </label>
                            <p-password
                                id="currentPassword"
                                formControlName="currentPassword"
                                [feedback]="false"
                                [toggleMask]="true"
                                styleClass="w-full"
                                inputStyleClass="w-full"
                                size="large"
                            />
                            <div
                                *ngIf="
                                    passwordForm.get('currentPassword')?.invalid &&
                                    (passwordForm.get('currentPassword')?.dirty ||
                                        passwordForm.get('currentPassword')?.touched)
                                "
                                class="mt-1 text-sm text-red-600"
                            >
                                <div *ngIf="passwordForm.get('currentPassword')?.errors?.['required']">
                                    Current password is required
                                </div>
                            </div>
                        </div>

                        <div>
                            <label for="newPassword" class="block text-sm font-medium text-gray-700 mb-1">
                                New Password
                            </label>
                            <qc-password-form
                                formControlName="newPassword"
                                [submitted]="passwordForm.get('newPassword')?.touched || false"
                            />
                        </div>

                        <div>
                            <label for="confirmPassword" class="block text-sm font-medium text-gray-700 mb-1">
                                Confirm Password
                            </label>
                            <p-password
                                id="confirmPassword"
                                formControlName="confirmPassword"
                                [feedback]="false"
                                [toggleMask]="true"
                                styleClass="w-full"
                                inputStyleClass="w-full"
                                size="large"
                            />
                            <div
                                *ngIf="
                                    passwordForm.get('confirmPassword')?.invalid &&
                                    (passwordForm.get('confirmPassword')?.dirty ||
                                        passwordForm.get('confirmPassword')?.touched)
                                "
                                class="mt-1 text-sm text-red-600"
                            >
                                <div *ngIf="passwordForm.get('confirmPassword')?.errors?.['required']">
                                    Please confirm your password
                                </div>
                            </div>
                            <div
                                *ngIf="
                                    passwordForm.errors?.['passwordMismatch'] &&
                                    passwordForm.get('confirmPassword')?.touched
                                "
                                class="mt-1 text-sm text-red-600"
                            >
                                Passwords do not match
                            </div>
                        </div>
                    </div>

                    <div class="flex justify-end">
                        <p-button
                            type="submit"
                            label="Change Password"
                            icon="pi pi-lock"
                            [disabled]="passwordForm.invalid || isSubmitting"
                            [loading]="isSubmitting"
                        />
                    </div>
                </form>
            </div>
        </div>

        <p-toast></p-toast>
    `,
})
export class PasswordChangeComponent {
    readonly #store = inject(Store);
    #formBuilder = inject(FormBuilder);
    #messageService = inject(MessageService);
    #authService = inject(AuthService);

    user$ = this.#store.select(AuthSelectors.selectUser);
    isAdmin$ = this.#store.select(AuthSelectors.selectIsAdmin);

    isSubmitting = false;

    passwordForm: FormGroup = this.#formBuilder.group(
        {
            currentPassword: ['', [Validators.required]],
            newPassword: ['', Validators.required],
            confirmPassword: ['', [Validators.required]],
        },
        { validators: this.passwordMatchValidator },
    );

    passwordMatchValidator(form: FormGroup) {
        const newPassword = form.get('newPassword')?.value;
        const confirmPassword = form.get('confirmPassword')?.value;

        return newPassword === confirmPassword ? null : { passwordMismatch: true };
    }

    onSubmit(): void {
        if (this.passwordForm.invalid) {
            return;
        }

        this.isSubmitting = true;

        const { currentPassword, newPassword, confirmPassword } = this.passwordForm.value;

        this.#authService
            .changePassword({ currentPassword, newPassword, confirmPassword })
            .pipe(finalize(() => (this.isSubmitting = false)))
            .subscribe({
                next: () => {
                    this.#messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Your password has been changed successfully',
                    });
                    this.passwordForm.reset();
                },
                error: (error) => {
                    this.#messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: error.error?.message || 'Failed to change password. Please try again.',
                    });
                },
            });
    }
}

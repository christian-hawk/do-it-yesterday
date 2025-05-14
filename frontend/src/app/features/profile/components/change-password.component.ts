import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { Store } from '@ngrx/store';
import { AuthSelectors } from '@/app/+state/auth';
import { AuthenticatedLayoutComponent } from '@/app/shared/layouts/authenticated-layout.component';

@Component({
    selector: 'app-change-password',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        CardModule,
        InputTextModule,
        PasswordModule,
        ToastModule,
        AuthenticatedLayoutComponent
    ],
    providers: [MessageService],
    template: `
        <app-authenticated-layout [userEmail]="(user$ | async)?.email || ''" [isAdmin]="!!(isAdmin$ | async)">
            <div class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div class="bg-white shadow rounded-lg overflow-hidden">
                    <div class="p-6">
                        <h2 class="text-xl font-semibold text-gray-800 mb-6">Change Password</h2>
                        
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
                                    ></p-password>
                                    <div 
                                        *ngIf="passwordForm.get('currentPassword')?.invalid && 
                                               (passwordForm.get('currentPassword')?.dirty || 
                                                passwordForm.get('currentPassword')?.touched)"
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
                                    <p-password 
                                        id="newPassword" 
                                        formControlName="newPassword"
                                        [toggleMask]="true"
                                        styleClass="w-full"
                                        inputStyleClass="w-full"
                                    ></p-password>
                                    <div 
                                        *ngIf="passwordForm.get('newPassword')?.invalid && 
                                               (passwordForm.get('newPassword')?.dirty || 
                                                passwordForm.get('newPassword')?.touched)"
                                        class="mt-1 text-sm text-red-600"
                                    >
                                        <div *ngIf="passwordForm.get('newPassword')?.errors?.['required']">
                                            New password is required
                                        </div>
                                        <div *ngIf="passwordForm.get('newPassword')?.errors?.['minlength']">
                                            Password must be at least 8 characters long
                                        </div>
                                        <div *ngIf="passwordForm.get('newPassword')?.errors?.['pattern']">
                                            Password must include at least one uppercase letter, one lowercase letter, 
                                            one number, and one special character
                                        </div>
                                    </div>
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
                                    ></p-password>
                                    <div 
                                        *ngIf="passwordForm.get('confirmPassword')?.invalid && 
                                               (passwordForm.get('confirmPassword')?.dirty || 
                                                passwordForm.get('confirmPassword')?.touched)"
                                        class="mt-1 text-sm text-red-600"
                                    >
                                        <div *ngIf="passwordForm.get('confirmPassword')?.errors?.['required']">
                                            Please confirm your password
                                        </div>
                                    </div>
                                    <div 
                                        *ngIf="passwordForm.errors?.['passwordMismatch'] && 
                                               passwordForm.get('confirmPassword')?.touched"
                                        class="mt-1 text-sm text-red-600"
                                    >
                                        Passwords do not match
                                    </div>
                                </div>
                            </div>
                            
                            <div class="flex justify-end">
                                <button 
                                    pButton 
                                    type="submit" 
                                    label="Change Password" 
                                    icon="pi pi-lock" 
                                    [disabled]="passwordForm.invalid || isSubmitting"
                                    [loading]="isSubmitting"
                                ></button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </app-authenticated-layout>
        <p-toast></p-toast>
    `,
})
export class ChangePasswordComponent {
    readonly #store = inject(Store);
    #formBuilder = inject(FormBuilder);
    #messageService = inject(MessageService);

    user$ = this.#store.select(AuthSelectors.selectUser);
    isAdmin$ = this.#store.select(AuthSelectors.selectIsAdmin);
    
    isSubmitting = false;
    
    passwordForm: FormGroup = this.#formBuilder.group({
        currentPassword: ['', [Validators.required]],
        newPassword: [
            '', 
            [
                Validators.required, 
                Validators.minLength(8),
                Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
            ]
        ],
        confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });
    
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
        
        setTimeout(() => {
            this.isSubmitting = false;
            this.#messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Your password has been changed successfully'
            });
            this.passwordForm.reset();
        }, 1500);
    }
} 
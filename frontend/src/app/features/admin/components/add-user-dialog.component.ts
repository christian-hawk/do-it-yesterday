import { Component, inject, signal, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { UserService } from '@/app/core/services';

@Component({
    selector: 'qc-add-user-dialog',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        DialogModule,
        InputTextModule,
        MessageModule,
    ],
    template: `
        <p-dialog
            [visible]="visible()"
            [modal]="true"
            [closable]="true"
            [draggable]="false"
            [resizable]="false"
            [style]="{ width: '500px' }"
            header="Add New User"
            (onHide)="onCancel()"
            (visibleChange)="onVisibleChange($event)"
        >
            <form [formGroup]="addUserForm" (ngSubmit)="onSubmit()">
                <div class="grid grid-cols-2 gap-4 mb-4">
                    <div>
                        <label for="firstName" class="block text-sm font-medium text-gray-700 mb-2">
                            First Name
                        </label>
                        <input
                            id="firstName"
                            type="text"
                            pInputText
                            formControlName="firstName"
                            class="w-full"
                            placeholder="Enter first name"
                        />
                    </div>
                    <div>
                        <label for="lastName" class="block text-sm font-medium text-gray-700 mb-2">
                            Last Name
                        </label>
                        <input
                            id="lastName"
                            type="text"
                            pInputText
                            formControlName="lastName"
                            class="w-full"
                            placeholder="Enter last name"
                        />
                    </div>
                </div>

                <div class="mb-4">
                    <label for="email" class="block text-sm font-medium text-gray-700 mb-2">
                        Email Address *
                    </label>
                    <input
                        id="email"
                        type="email"
                        pInputText
                        formControlName="email"
                        class="w-full"
                        placeholder="Enter user email"
                        [ngClass]="{ 'ng-invalid ng-dirty': submitted && addUserForm.controls.email.errors }"
                    />
                    <small
                        *ngIf="submitted && addUserForm.controls.email.errors?.['required']"
                        class="text-red-500 text-xs mt-1 block"
                    >
                        Email is required
                    </small>
                    <small
                        *ngIf="submitted && addUserForm.controls.email.errors?.['email']"
                        class="text-red-500 text-xs mt-1 block"
                    >
                        Please enter a valid email address
                    </small>
                </div>

                       <div class="mb-4 p-3 bg-blue-50 rounded-lg">
                           <div class="flex items-start">
                               <i class="pi pi-info-circle text-blue-600 mr-2 mt-0.5"></i>
                               <div class="text-sm text-blue-800">
                                   <p class="font-medium">Account Setup</p>
                                   <p class="mt-1">The user will receive an email with a link to set up their password and complete account activation.</p>
                               </div>
                           </div>
                       </div>

                <div class="mb-6">
                    <p-message
                        *ngIf="errorMessage"
                        severity="error"
                        size="small"
                        icon="pi pi-exclamation-circle"
                        [text]="errorMessage"
                        styleClass="w-full"
                    />
                </div>

                <div class="flex justify-end space-x-2">
                    <p-button
                        type="button"
                        label="Cancel"
                        icon="pi pi-times"
                        severity="secondary"
                        (click)="onCancel()"
                        [disabled]="isLoading"
                    />
                    <p-button
                        type="submit"
                        label="Add User"
                        icon="pi pi-user-plus"
                        [loading]="isLoading"
                        [disabled]="isLoading"
                    />
                </div>
            </form>
        </p-dialog>
    `,
})
export class AddUserDialogComponent {
    readonly #userService = inject(UserService);
    readonly #messageService = inject(MessageService);
    readonly #formBuilder = inject(FormBuilder);

    // Inputs
    visible = input<boolean>(false);

    // Outputs
    userAdded = output<{ email: string; firstName?: string; lastName?: string }>();
    cancelled = output<void>();

    // Form
    addUserForm: FormGroup;
    submitted = false;
    isLoading = false;
    errorMessage = '';

    constructor() {
        this.addUserForm = this.#formBuilder.group({
            firstName: [''],
            lastName: [''],
            email: ['', [Validators.required, Validators.email]],
        });
    }

    onSubmit(): void {
        this.submitted = true;
        this.errorMessage = '';

        if (this.addUserForm.invalid) {
            return;
        }

        this.isLoading = true;
        const { email, firstName, lastName } = this.addUserForm.value;

        this.#userService.register(email, firstName, lastName).subscribe({
            next: (response) => {
                this.isLoading = false;
                this.#messageService.add({
                    severity: 'success',
                    summary: 'User Added',
                    detail: 'User created successfully. Password setup email sent to user.',
                });
                this.userAdded.emit({ email, firstName, lastName });
                this.resetForm();
            },
            error: (error) => {
                this.isLoading = false;

                if (error.status === 409) {
                    this.errorMessage = 'Email already exists';
                } else if (error.status === 400) {
                    this.errorMessage = 'Invalid input. Please check your information.';
                } else if (error.status === 401) {
                    this.errorMessage = 'Unauthorized. Please log in again.';
                } else if (error.status === 403) {
                    this.errorMessage = 'Access denied. You do not have permission to add users.';
                } else {
                    this.errorMessage = 'An error occurred. Please try again.';
                }
            },
        });
    }

    onCancel(): void {
        this.resetForm();
        this.cancelled.emit();
    }

    onVisibleChange(visible: boolean): void {
        if (!visible) {
            this.onCancel();
        }
    }

    private resetForm(): void {
        this.addUserForm.reset();
        this.submitted = false;
        this.errorMessage = '';
        this.isLoading = false;
    }
}

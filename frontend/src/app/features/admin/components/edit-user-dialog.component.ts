import { Component, inject, input, output, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { AdminUserService } from '@/app/core/services';
import { UserResponseDto } from '@qc/shared/dto';

@Component({
    selector: 'qc-edit-user-dialog',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, ButtonModule, DialogModule, InputTextModule, MessageModule],
    template: `
        <p-dialog
            [visible]="visible()"
            [modal]="true"
            [closable]="true"
            [draggable]="false"
            [resizable]="false"
            [style]="{ width: '500px' }"
            header="Edit User"
            (onHide)="onCancel()"
            (visibleChange)="onVisibleChange($event)"
        >
            <form [formGroup]="editUserForm" (ngSubmit)="onSubmit()">
                <div class="grid grid-cols-2 gap-4 mb-4">
                    <div>
                        <label for="firstName" class="block text-sm font-medium text-gray-700 mb-2"> First Name </label>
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
                        <label for="lastName" class="block text-sm font-medium text-gray-700 mb-2"> Last Name </label>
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
                    <label for="email" class="block text-sm font-medium text-gray-700 mb-2"> Email Address * </label>
                    <input
                        id="email"
                        type="email"
                        pInputText
                        formControlName="email"
                        class="w-full"
                        placeholder="Enter user email"
                        [ngClass]="{ 'ng-invalid ng-dirty': submitted && editUserForm.controls['email'].errors }"
                    />
                    <small
                        *ngIf="submitted && editUserForm.controls['email'].errors?.['required']"
                        class="text-red-500 text-xs mt-1 block"
                    >
                        Email is required
                    </small>
                    <small
                        *ngIf="submitted && editUserForm.controls['email'].errors?.['email']"
                        class="text-red-500 text-xs mt-1 block"
                    >
                        Please enter a valid email address
                    </small>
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
                        label="Save Changes"
                        icon="pi pi-check"
                        [loading]="isLoading"
                        [disabled]="isLoading"
                    />
                </div>
            </form>
        </p-dialog>
    `,
})
export class EditUserDialogComponent implements OnChanges {
    readonly #adminUserService = inject(AdminUserService);
    readonly #messageService = inject(MessageService);
    readonly #formBuilder = inject(FormBuilder);

    // Inputs
    visible = input<boolean>(false);
    user = input<UserResponseDto | null>(null);

    // Outputs
    userUpdated = output<void>();
    cancelled = output<void>();

    // Form
    editUserForm: FormGroup;
    submitted = false;
    isLoading = false;
    errorMessage = '';

    constructor() {
        this.editUserForm = this.#formBuilder.group({
            firstName: [''],
            lastName: [''],
            email: ['', [Validators.required, Validators.email]],
        });
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['user'] || changes['visible']) {
            const currentUser = this.user();
            if (currentUser && this.visible()) {
                this.editUserForm.patchValue({
                    firstName: currentUser.firstName || '',
                    lastName: currentUser.lastName || '',
                    email: currentUser.email || '',
                });
            }
        }
    }

    onSubmit(): void {
        this.submitted = true;
        this.errorMessage = '';

        if (this.editUserForm.invalid) {
            return;
        }

        const currentUser = this.user();
        if (!currentUser) {
            return;
        }

        this.isLoading = true;
        const { email, firstName, lastName } = this.editUserForm.value;

        this.#adminUserService
            .updateUser(currentUser.id, {
                email,
                firstName: firstName || undefined,
                lastName: lastName || undefined,
            })
            .subscribe({
                next: () => {
                    this.isLoading = false;
                    this.#messageService.add({
                        severity: 'success',
                        summary: 'User Updated',
                        detail: 'User details have been updated successfully.',
                    });
                    this.userUpdated.emit();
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
                        this.errorMessage = 'Access denied. You do not have permission to edit users.';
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
        this.editUserForm.reset();
        this.submitted = false;
        this.errorMessage = '';
        this.isLoading = false;
    }
}

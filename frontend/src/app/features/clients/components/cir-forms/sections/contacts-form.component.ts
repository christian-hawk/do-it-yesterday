import { Component, OnInit, inject, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormControl } from '@angular/forms';
import { takeUntil } from 'rxjs/operators';
import { InputTextModule } from 'primeng/inputtext';
import { Button } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DialogModule } from 'primeng/dialog';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { ContactSelectorComponent } from '../../../../../shared/components/entity-selection';
import { ContactResponseDto, ContactWithRoleResponseDto } from '@qc/shared';

enum ContactMode {
    SEARCH = 'search',
    CREATE = 'create',
    DISPLAY = 'display',
}

@Component({
    selector: 'qc-contacts-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        Button,
        CardModule,
        DialogModule,
        ContactSelectorComponent,
    ],
    template: `
        <div class="space-y-6">
            <div *ngIf="mode() === 'search'" class="space-y-6">
                <qc-contact-selector
                    [disabled]="isReadOnly"
                    (contactSelected)="onContactSelectedFromSelector($event)"
                />

                <div class="text-center">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="switchToCreateMode()"
                        icon="pi pi-plus"
                        label="Create New Contact Instead"
                        size="small"
                    />
                </div>
            </div>

            <div *ngIf="mode() === 'display'" class="space-y-4">
                <div class="mb-4 flex justify-between items-center">
                    <h3 class="text-lg font-semibold text-gray-800">{{ selectedContact()?.fullName }}</h3>
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="openEditModal()"
                        icon="pi pi-pencil"
                        label="Edit Contact"
                        size="small"
                    />
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="block font-medium text-gray-700 mb-1">Position Title:</label>
                        <span class="text-gray-900">{{ selectedContact()?.positionTitle || 'Not specified' }}</span>
                    </div>
                    <div>
                        <label class="block font-medium text-gray-700 mb-1">Email:</label>
                        <span class="text-gray-900">{{ selectedContact()?.email || 'Not specified' }}</span>
                    </div>
                    <div>
                        <label class="block font-medium text-gray-700 mb-1">Phone:</label>
                        <span class="text-gray-900">{{ selectedContact()?.phone || 'Not specified' }}</span>
                    </div>
                </div>

                <div class="mt-6 p-4 bg-gray-50 rounded-lg">
                    <h4 class="font-medium text-gray-800 mb-3">Role Context</h4>
                    <form [formGroup]="form">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div class="form-field">
                                <label class="block font-medium text-gray-700 mb-2">Context</label>
                                <input
                                    pInputText
                                    formControlName="context"
                                    placeholder="e.g., Emergency Contact, Brand Manager"
                                    class="w-full"
                                />
                            </div>
                            <div class="form-field">
                                <label class="block font-medium text-gray-700 mb-2">Role Description</label>
                                <input
                                    pInputText
                                    formControlName="roleDescription"
                                    placeholder="Role in organization"
                                    class="w-full"
                                />
                            </div>
                        </div>
                    </form>
                </div>
            </div>

            <div *ngIf="mode() === 'create'" class="space-y-4">
                <p-button
                    severity="secondary"
                    variant="outlined"
                    (click)="switchToSearchMode()"
                    icon="pi pi-arrow-left"
                    label="Back to Search"
                    size="small"
                    styleClass="mb-4"
                />

                <form [formGroup]="form" class="space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2"> Full Name * </label>
                            <input
                                pInputText
                                formControlName="fullName"
                                placeholder="Enter full name"
                                class="w-full"
                                [class.ng-invalid]="hasFieldError('fullName')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('fullName')" class="error-message">
                                {{ getFieldError('fullName') }}
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2"> Position Title </label>
                            <input
                                pInputText
                                formControlName="positionTitle"
                                placeholder="Job title"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2"> Email </label>
                            <input
                                pInputText
                                type="email"
                                formControlName="email"
                                placeholder="email@domain.com"
                                class="w-full"
                                [class.ng-invalid]="hasFieldError('email')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('email')" class="error-message">
                                {{ getFieldError('email') }}
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2"> Phone </label>
                            <input
                                pInputText
                                formControlName="phone"
                                placeholder="+1 (555) 123-4567"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2"> Context </label>
                            <input
                                pInputText
                                formControlName="context"
                                placeholder="e.g., Emergency Contact, Brand Manager"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2"> Role Description </label>
                            <input
                                pInputText
                                formControlName="roleDescription"
                                placeholder="Role in organization"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>
                    </div>
                </form>
            </div>

            <!-- Edit Contact Modal -->
            <p-dialog
                [(visible)]="showEditModal"
                [modal]="true"
                [style]="{ width: '50vw' }"
                [draggable]="false"
                [resizable]="false"
                header="Edit Contact"
                styleClass="p-dialog-header-minimize"
            >
                <div class="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div class="flex items-start">
                        <svg class="w-5 h-5 text-yellow-600 mt-0.5 mr-3" fill="currentColor" viewBox="0 0 20 20">
                            <path
                                fill-rule="evenodd"
                                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                                clip-rule="evenodd"
                            />
                        </svg>
                        <div>
                            <h4 class="text-sm font-medium text-yellow-800">Global Resource Update</h4>
                            <p class="text-sm text-yellow-700 mt-1">
                                Changes to this contact will be visible in all Client Information Records and
                                Organizations where this contact is assigned.
                            </p>
                        </div>
                    </div>
                </div>
                <form [formGroup]="editForm" class="space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2"> Full Name * </label>
                            <input
                                pInputText
                                formControlName="fullName"
                                placeholder="Enter full name"
                                class="w-full"
                                [class.ng-invalid]="hasEditFieldError('fullName')"
                            />
                            <div *ngIf="getEditFieldError('fullName')" class="error-message">
                                {{ getEditFieldError('fullName') }}
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2"> Position Title </label>
                            <input pInputText formControlName="positionTitle" placeholder="Job title" class="w-full" />
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2"> Email </label>
                            <input
                                pInputText
                                type="email"
                                formControlName="email"
                                placeholder="email@domain.com"
                                class="w-full"
                                [class.ng-invalid]="hasEditFieldError('email')"
                            />
                            <div *ngIf="getEditFieldError('email')" class="error-message">
                                {{ getEditFieldError('email') }}
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2"> Phone </label>
                            <input pInputText formControlName="phone" placeholder="+1 (555) 123-4567" class="w-full" />
                        </div>
                    </div>
                </form>

                <div class="flex justify-end gap-2 mt-6">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="closeEditModal()"
                        label="Cancel"
                        size="small"
                    />
                    <p-button
                        severity="primary"
                        (click)="saveContactEdit()"
                        label="Save Changes"
                        size="small"
                        [disabled]="!editForm.valid"
                    />
                </div>
            </p-dialog>
        </div>
    `,
    styles: [
        `
            .form-field > * + * {
                margin-top: 0.25rem;
            }

            .error-message {
                color: #f43f5e;
                font-size: 0.75rem;
                margin-top: 0.25rem;
            }
        `,
    ],
})
export class ContactsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.CONTACTS;
    private clientRecordsService = inject(ClientRecordsService);

    mode = signal<ContactMode>(ContactMode.SEARCH);
    selectedContact = signal<ContactWithRoleResponseDto | null>(null);
    showEditModal = signal<boolean>(false);

    editForm!: FormGroup;

    isFormValid = computed(() => {
        const currentMode = this.mode();
        if (currentMode === ContactMode.DISPLAY) {
            return !!this.selectedContact();
        } else if (currentMode === ContactMode.CREATE) {
            return this.form.valid;
        }
        return false;
    });

    createForm(): FormGroup {
        return this.fb.group({
            id: [''],
            entityContactId: [''],
            fullName: ['', [Validators.required, Validators.maxLength(255)]],
            positionTitle: ['', [Validators.maxLength(255)]],
            email: ['', [Validators.email, Validators.maxLength(255)]],
            phone: ['', [Validators.maxLength(50)]],
            context: ['', [Validators.maxLength(255)]],
            roleDescription: ['', [Validators.maxLength(255)]],
        });
    }

    createEditForm(): FormGroup {
        return this.fb.group({
            id: [''],
            fullName: ['', [Validators.required, Validators.maxLength(255)]],
            positionTitle: ['', [Validators.maxLength(255)]],
            email: ['', [Validators.email, Validators.maxLength(255)]],
            phone: ['', [Validators.maxLength(50)]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
        this.editForm = this.createEditForm();
        this.setupValidationWatcher();
        this.checkInitialData();
    }

    private checkInitialData(): void {
        if (this.initialData && this.initialData.id) {
            const contactWithRole: ContactWithRoleResponseDto = {
                ...this.initialData,
                entityContactId: this.initialData.entityContactId || '',
                context: this.initialData.context || '',
                roleDescription: this.initialData.roleDescription || '',
            };
            this.selectedContact.set(contactWithRole);
            this.mode.set(ContactMode.DISPLAY);
            this.form.patchValue({
                id: this.initialData.id,
                entityContactId: this.initialData.entityContactId || '',
                fullName: this.initialData.fullName || '',
                positionTitle: this.initialData.positionTitle || '',
                email: this.initialData.email || '',
                phone: this.initialData.phone || '',
                context: this.initialData.context || '',
                roleDescription: this.initialData.roleDescription || '',
            });
            this.formChange.emit(this.form.value);
        }
        this.validationChange.emit(this.isFormValid());
    }

    private setupValidationWatcher(): void {
        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.validationChange.emit(this.isFormValid());
        });

        this.form.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            if (this.mode() === ContactMode.CREATE || this.mode() === ContactMode.DISPLAY) {
                this.formChange.emit(this.form.value);
            }
        });
    }

    onContactSelectedFromSelector(contact: ContactResponseDto): void {
        const contactWithRole: ContactWithRoleResponseDto = {
            ...contact,
            entityContactId: '',
            context: '',
            roleDescription: '',
        };
        this.selectedContact.set(contactWithRole);
        this.mode.set(ContactMode.DISPLAY);
        this.form.patchValue({
            id: contact.id,
            entityContactId: '',
            fullName: contact.fullName,
            positionTitle: contact.positionTitle,
            email: contact.email,
            phone: contact.phone,
            context: '',
            roleDescription: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isFormValid());
    }

    switchToCreateMode(): void {
        this.mode.set(ContactMode.CREATE);
        this.form.reset();
        this.selectedContact.set(null);
        this.validationChange.emit(this.isFormValid());
    }

    switchToSearchMode(): void {
        this.mode.set(ContactMode.SEARCH);
        this.form.reset();
        this.selectedContact.set(null);
        this.validationChange.emit(this.isFormValid());
    }

    openEditModal(): void {
        const contact = this.selectedContact();
        if (contact) {
            this.editForm.patchValue({
                id: contact.id,
                fullName: contact.fullName,
                positionTitle: contact.positionTitle,
                email: contact.email,
                phone: contact.phone,
            });
            this.showEditModal.set(true);
        }
    }

    closeEditModal(): void {
        this.showEditModal.set(false);
        this.editForm.reset();
    }

    saveContactEdit(): void {
        if (this.editForm.valid) {
            const editedContact = this.editForm.value;

            this.clientRecordsService
                .updateContact(editedContact.id, editedContact)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (updatedContact) => {
                        // Update the selected contact, preserving context, roleDescription and entityContactId
                        const currentEntityContactId = this.form.get('entityContactId')?.value || '';
                        const currentContext = this.form.get('context')?.value || '';
                        const currentRoleDescription = this.form.get('roleDescription')?.value || '';

                        const contactWithRole: ContactWithRoleResponseDto = {
                            ...updatedContact,
                            entityContactId: currentEntityContactId,
                            context: currentContext,
                            roleDescription: currentRoleDescription,
                        };

                        this.selectedContact.set(contactWithRole);

                        // Update the form
                        this.form.patchValue({
                            id: updatedContact.id,
                            entityContactId: currentEntityContactId,
                            fullName: updatedContact.fullName,
                            positionTitle: updatedContact.positionTitle,
                            email: updatedContact.email,
                            phone: updatedContact.phone,
                            context: currentContext,
                            roleDescription: currentRoleDescription,
                        });

                        this.formChange.emit(this.form.value);
                        this.closeEditModal();

                        // Show success message or notification here
                        console.log('Contact updated successfully');
                    },
                    error: (error) => {
                        console.error('Error updating contact:', error);
                        // Show error message or notification here
                    },
                });
        }
    }

    hasEditFieldError(fieldName: string): boolean {
        const field = this.editForm.get(fieldName);
        return !!(field && field.invalid && (field.dirty || field.touched));
    }

    getEditFieldError(fieldName: string): string | null {
        const field = this.editForm.get(fieldName);
        if (field && field.errors && (field.dirty || field.touched)) {
            if (field.errors['required']) {
                return `${fieldName} is required`;
            }
            if (field.errors['maxlength']) {
                return `${fieldName} is too long`;
            }
            if (field.errors['email']) {
                return `Please enter a valid email address`;
            }
        }
        return null;
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
    }
}

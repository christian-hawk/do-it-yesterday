import { Component, OnInit, inject, computed, signal, ViewChild, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormControl, FormBuilder } from '@angular/forms';
import { takeUntil } from 'rxjs/operators';
import { InputTextModule } from 'primeng/inputtext';
import { Button } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { ContactFormService } from '../../../../../shared/services/contact-form.service';
import { ContactSelectorWrapperComponent } from '../../../../../shared/components/contact-selector-wrapper/contact-selector-wrapper.component';
import { ContactFormComponent } from '../../../../../shared/components/contact-form/contact-form.component';
import { ContactResponseDto, ContactWithRoleResponseDto } from '@qc/shared';
import {
    ContactWithRole,
    ContactSelectorConfig,
    ContactFormConfig,
} from '../../../../../shared/interfaces/contact.interface';

enum ContactMode {
    SEARCH = 'search',
    CREATE = 'create',
    EDIT = 'edit',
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
        ContactSelectorWrapperComponent,
        ContactFormComponent,
    ],
    template: `
        <div class="space-y-6">
            <div *ngIf="mode() === 'search'" class="space-y-6">
                <qc-contact-selector-wrapper
                    #contactSelectorWrapper
                    [selectorConfig]="selectorConfig()"
                    [showCreateButton]="true"
                    [showRoleContextFields]="true"
                    [useInlineMode]="true"
                    (contactSelected)="onContactSelected($event)"
                    (contactCreated)="onContactCreatedFromWrapper($event)"
                    (validationChange)="onContactValidationChange($event)"
                />
            </div>

            <div *ngIf="mode() === 'display'" class="space-y-4">
                <div class="mb-4 flex justify-between items-center">
                    <h3 class="text-lg font-bold">{{ selectedContact()?.fullName }}</h3>
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="switchToEditMode()"
                        icon="pi pi-pencil"
                        label="Edit Contact"
                        size="small"
                    />
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <div class="text-sm mb-1 opacity-50">Position Title</div>
                        {{ selectedContact()?.positionTitle || 'Not specified' }}
                    </div>
                    <div>
                        <div class="text-sm mb-1 opacity-50">Email</div>
                        {{ selectedContact()?.email || 'Not specified' }}
                    </div>
                    <div>
                        <div class="text-sm mb-1 opacity-50">Phone</div>
                        {{ selectedContact()?.phone || 'Not specified' }}
                    </div>
                </div>

                <form [formGroup]="form" class="border-t border-t-gray-200 pt-6 mt-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="form-field">
                            <label class="block text-sm mb-1">Context</label>
                            <input
                                pInputText
                                formControlName="context"
                                placeholder="e.g., Emergency Contact, Brand Manager"
                                class="w-full"
                            />
                        </div>
                        <div class="form-field">
                            <label class="block text-sm mb-1">Role Description</label>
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

            <div *ngIf="mode() === 'create'" class="space-y-4">
                <qc-contact-form
                    [config]="contactFormConfig()"
                    [deferSave]="true"
                    (save)="onContactCreated($event)"
                    (cancel)="switchToSearchMode()"
                    (validityChange)="onFormValidityChange($event)"
                />
            </div>

            <div *ngIf="mode() === 'edit'" class="space-y-4">
                <div class="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div class="flex items-start">
                        <span class="material-symbols-outlined w-5 h-5 text-yellow-600 mt-0.5 mr-3"> warning </span>
                        <div>
                            <h4 class="text-sm font-medium text-yellow-800">Global Resource Update</h4>
                            <p class="text-sm text-yellow-700 mt-1">
                                Changes to this contact will be visible in all Client Information Records and
                                Organizations where this contact is assigned.
                            </p>
                        </div>
                    </div>
                </div>

                <qc-contact-form
                    [contact]="selectedContact()"
                    [config]="contactFormConfig()"
                    [deferSave]="true"
                    (save)="onContactUpdated($event)"
                    (cancel)="switchToDisplayMode()"
                    (validityChange)="onFormValidityChange($event)"
                />
            </div>
        </div>
    `,
})
export class ContactsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.CONTACTS;
    @Output() contactSelected = new EventEmitter<ContactWithRoleResponseDto>();
    @Output() contactCreated = new EventEmitter<ContactWithRole>();
    @Output() contactUpdated = new EventEmitter<ContactWithRole>();


    private contactFormService = inject(ContactFormService);

    @ViewChild('contactSelectorWrapper') contactSelectorWrapper!: ContactSelectorWrapperComponent;

    mode = signal<ContactMode>(ContactMode.SEARCH);
    selectedContact = signal<ContactWithRoleResponseDto | null>(null);
    selectorIsValid = signal<boolean>(true);

    selectorConfig = signal<ContactSelectorConfig>({
        showCreateButton: false,
        label: 'Contact',
        required: true,
    });

    contactFormConfig = signal<Partial<ContactFormConfig>>({
        showRoleFields: true,
        showContextField: true,
        requiredFields: ['fullName'],
    });

    constructor(protected override fb: FormBuilder) {
        super(fb);
        this.form = this.fb.group({
            id: [''],
            entityContactId: [''],
            fullName: [''],
            positionTitle: [''],
            email: [''],
            phone: [''],
            context: [''],
            roleDescription: [''],
        });
    }

    isFormValid = computed(() => {
        const currentMode = this.mode();
        if (currentMode === ContactMode.DISPLAY) {
            return !!this.selectedContact();
        } else if (currentMode === ContactMode.SEARCH) {
            return !!this.selectedContact() && this.selectorIsValid();
        }
        return this.form.valid;
    });

    createForm(): FormGroup {
        if (!this.contactFormService) {
            return this.fb.group({
                id: [''],
                entityContactId: [''],
                fullName: [''],
                positionTitle: [''],
                email: [''],
                phone: [''],
                context: [''],
                roleDescription: [''],
            });
        }
        return this.contactFormService.createContactForm({
            showRoleFields: true,
            showContextField: true,
            requiredFields: ['fullName'],
        });
    }

    override ngOnInit(): void {
        this.form = this.contactFormService.createContactForm({
            showRoleFields: true,
            showContextField: true,
            requiredFields: ['fullName'],
        });

        this.setupFormSubscriptions();
        this.initializeFormData();
        this.updateFormDisabledState();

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
            this.populateFormFromContact(contactWithRole);
        } else {
            this.mode.set(ContactMode.SEARCH);
            this.selectedContact.set(null);
            this.selectorIsValid.set(false);
            this.form.reset();
        }
        this.validationChange.emit(this.isFormValid());
    }

    private setupValidationWatcher(): void {
        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.validationChange.emit(this.isFormValid());
        });

        this.form.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.formChange.emit(this.form.value);
        });
    }

    private populateFormFromContact(contact: ContactWithRoleResponseDto): void {
        this.form.patchValue({
            id: contact.id,
            entityContactId: contact.entityContactId || '',
            fullName: contact.fullName,
            positionTitle: contact.positionTitle,
            email: contact.email,
            phone: contact.phone,
            context: contact.context || '',
            roleDescription: contact.roleDescription || '',
        });
        this.formChange.emit(this.form.value);
    }

    onContactSelected(result: any): void {
        const { contact, roleDescription, context } = result;
        const contactWithRole: ContactWithRoleResponseDto = {
            ...contact,
            entityContactId: '',
            context,
            roleDescription,
        };
        this.selectedContact.set(contactWithRole);
        this.selectorIsValid.set(true);
        this.mode.set(ContactMode.DISPLAY);
        this.populateFormFromContact(contactWithRole);
        this.validationChange.emit(this.isFormValid());
        this.contactSelected.emit(contactWithRole);
    }

    onContactCreatedFromWrapper(result: any): void {
        const { contact, roleDescription, context } = result;
        const contactWithRole: ContactWithRoleResponseDto = {
            ...contact,
            entityContactId: '',
            context,
            roleDescription,
        };
        this.selectedContact.set(contactWithRole);
        this.selectorIsValid.set(true);
        this.mode.set(ContactMode.DISPLAY);
        this.populateFormFromContact(contactWithRole);
        this.validationChange.emit(this.isFormValid());

        this.contactCreated.emit(contactWithRole);
    }

    onContactCreated(contact: ContactWithRole): void {
        const contactWithRole: ContactWithRoleResponseDto = {
            ...contact,
            entityContactId: '',
        };
        this.selectedContact.set(contactWithRole);
        this.populateFormFromContact(contactWithRole);
        this.mode.set(ContactMode.DISPLAY);
        this.validationChange.emit(this.isFormValid());

        // Emit for deferred save in bulk update
        this.contactCreated.emit(contactWithRole);
    }

    onContactUpdated(contact: ContactWithRole): void {
        const contactWithRole: ContactWithRoleResponseDto = {
            ...contact,
            entityContactId: this.form.get('entityContactId')?.value || '',
        };
        this.selectedContact.set(contactWithRole);
        this.populateFormFromContact(contactWithRole);
        this.mode.set(ContactMode.DISPLAY);
        this.validationChange.emit(this.isFormValid());
        // Emit for deferred save in bulk update
        this.contactUpdated.emit(contactWithRole);
    }

    onFormValidityChange(isValid: boolean): void {
        this.validationChange.emit(isValid);
    }

    onContactValidationChange(isValid: boolean): void {
        this.selectorIsValid.set(isValid);
        this.validationChange.emit(this.isFormValid());
    }

    switchToEditMode(): void {
        this.mode.set(ContactMode.EDIT);
    }

    switchToDisplayMode(): void {
        this.mode.set(ContactMode.DISPLAY);
    }

    switchToSearchMode(): void {
        this.mode.set(ContactMode.SEARCH);
        this.form.reset();
        this.selectedContact.set(null);
        this.selectorIsValid.set(false);
        this.validationChange.emit(this.isFormValid());
    }

    validateAndShowErrors(): void {
        this.form.markAllAsTouched();
        this.form.updateValueAndValidity();

        this.contactSelectorWrapper?.markAsTouched();

        if (this.form.invalid) {
            const firstErrorField = document.querySelector('.border-rose-500');
            if (firstErrorField) {
                firstErrorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    }

    override validate(): boolean {
        this.validateAndShowErrors();
        return this.isFormValid();
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
    }
}

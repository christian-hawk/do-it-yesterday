import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { takeUntil } from 'rxjs/operators';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule, AutoCompleteSelectEvent } from 'primeng/autocomplete';
import { Button } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { ContactResponseDto } from '@qc/shared';

export enum ContactMode {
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
        AutoCompleteModule,
        Button,
        CardModule,
    ],
    template: `
        <div class="space-y-6">
            <div *ngIf="mode() === 'search'" class="space-y-6">
                <div class="space-y-3">
                    <div class="relative">
                        <p-autoComplete
                            [formControl]="searchControl"
                            [suggestions]="filteredContacts()"
                            field="fullName"
                            placeholder="Select or search for contact..."
                            (completeMethod)="searchContacts($event)"
                            (onSelect)="onContactSelected($event)"
                            [dropdown]="true"
                            styleClass="w-full"
                            inputStyleClass="w-full p-3"
                            panelStyleClass="autocomplete-panel"
                            scrollHeight="200px"
                            [minLength]="0"
                            appendTo="body"
                        >
                            <ng-template let-contact pTemplate="item">
                                <div class="p-3 hover:bg-gray-50">
                                    <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                                    <div class="text-sm text-gray-500 mt-1">{{ contact.positionTitle || 'No position' }}</div>
                                    <div class="text-sm text-gray-400">{{ contact.email }}</div>
                                </div>
                            </ng-template>
                        </p-autoComplete>
                    </div>
                </div>
                
                <div class="text-center">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="switchToCreateMode()"
                        icon="pi pi-plus"
                        label="Add New Contact"
                        size="small"
                    />
                </div>
            </div>

            <div *ngIf="mode() === 'display'" class="space-y-4">
                <div class="flex justify-between items-start mb-4">
                    <h3 class="text-lg font-semibold text-gray-800">{{ selectedContact()?.fullName }}</h3>
                    <p-button
                        icon="pi pi-times"
                        severity="danger"
                        [text]="true"
                        (click)="removeContact()"
                        class="ml-2"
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
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2">Context</label>
                            <input
                                pInputText
                                formControlName="context"
                                placeholder="e.g., Emergency Contact, Brand Manager"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>
                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2">Role Description</label>
                            <input
                                pInputText
                                formControlName="roleDescription"
                                placeholder="Role in organization"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>
                    </div>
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
                            <label class="block font-medium text-gray-700 mb-2">
                                Full Name *
                            </label>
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
                            <label class="block font-medium text-gray-700 mb-2">
                                Position Title
                            </label>
                            <input
                                pInputText
                                formControlName="positionTitle"
                                placeholder="Job title"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2">
                                Email
                            </label>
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
                            <label class="block font-medium text-gray-700 mb-2">
                                Phone
                            </label>
                            <input
                                pInputText
                                formControlName="phone"
                                placeholder="+1 (555) 123-4567"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2">
                                Context
                            </label>
                            <input
                                pInputText
                                formControlName="context"
                                placeholder="e.g., Emergency Contact, Brand Manager"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-2">
                                Role Description
                            </label>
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

            :host ::ng-deep .autocomplete-panel {
                z-index: 9999 !important;
                box-shadow:
                    0 4px 6px -1px rgba(0, 0, 0, 0.1),
                    0 2px 4px -1px rgba(0, 0, 0, 0.06);
                border: 1px solid #e5e7eb;
                border-radius: 0.375rem;
                background: white;
            }

            :host ::ng-deep .p-autocomplete-panel {
                z-index: 9999 !important;
            }
        `,
    ],
})
export class ContactsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.CONTACTS;
    private clientRecordsService = inject(ClientRecordsService);

    mode = signal<ContactMode>(ContactMode.SEARCH);
    allContacts = signal<ContactResponseDto[]>([]);
    filteredContacts = signal<ContactResponseDto[]>([]);
    selectedContact = signal<ContactResponseDto | null>(null);

    searchControl = new FormControl('');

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
            fullName: ['', [Validators.required, Validators.maxLength(255)]],
            positionTitle: ['', [Validators.maxLength(255)]],
            email: ['', [Validators.email, Validators.maxLength(255)]],
            phone: ['', [Validators.maxLength(50)]],
            context: ['', [Validators.maxLength(255)]],
            roleDescription: ['', [Validators.maxLength(255)]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
        this.loadContacts();
        this.setupValidationWatcher();
        this.checkInitialData();
    }

    private checkInitialData(): void {
        if (this.initialData && this.initialData.id) {
            this.selectedContact.set(this.initialData);
            this.mode.set(ContactMode.DISPLAY);
            return;
        }

        const formData = this.form.value;
        if (formData.id) {
            this.clientRecordsService
                .getContact(formData.id)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (contact) => {
                        this.selectedContact.set(contact);
                        this.mode.set(ContactMode.DISPLAY);
                    },
                    error: (error) => {
                        console.error('Failed to load contact:', error);
                        this.mode.set(ContactMode.SEARCH);
                    },
                });
        } else if (formData.fullName && formData.email) {
            this.mode.set(ContactMode.CREATE);
        }
    }

    private loadContacts(): void {
        console.log('Loading contacts...');
        this.allContacts.set([]);
    }

    private setupValidationWatcher(): void {
        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.validationChange.emit(this.isFormValid());
        });
    }

    loadInitialContacts(): void {
        if (this.filteredContacts().length > 0) {
            return;
        }

        this.clientRecordsService
            .searchContacts('', 20)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (contacts) => {
                    console.log('Initial contacts loaded:', contacts);
                    this.filteredContacts.set(contacts);
                },
                error: (error) => {
                    console.error('Failed to load initial contacts:', error);
                    this.filteredContacts.set([]);
                },
            });
    }

    searchContacts(event: any): void {
        const query = event.query;
        console.log('Searching contacts with query:', query);
        
        if (!query || query.length === 0) {
            this.loadInitialContacts();
            return;
        }
        
        this.clientRecordsService
            .searchContacts(query, 15)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (contacts) => {
                    console.log('Search results:', contacts);
                    this.filteredContacts.set(contacts);
                },
                error: (error) => {
                    console.error('Failed to search contacts:', error);
                    this.filteredContacts.set([]);
                },
            });
    }

    onContactSelected(event: any): void {
        const contact: ContactResponseDto = event.value || event;
        this.selectedContact.set(contact);
        this.mode.set(ContactMode.DISPLAY);
        this.form.patchValue({
            id: contact.id,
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
        this.searchControl.setValue('');
        this.validationChange.emit(this.isFormValid());
    }

    removeContact(): void {
        this.selectedContact.set(null);
        this.mode.set(ContactMode.SEARCH);
        this.form.reset();
        this.searchControl.setValue('');
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isFormValid());
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
    }
} 
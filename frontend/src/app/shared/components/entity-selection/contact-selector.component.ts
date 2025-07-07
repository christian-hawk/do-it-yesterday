import { Component, OnInit, OnChanges, SimpleChanges, Input, Output, EventEmitter, inject, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormControl, FormBuilder } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { Button } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ClientRecordsService } from '../../../core/services/client-records.service';
import { ContactResponseDto } from '@qc/shared';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

@Component({
    selector: 'qc-contact-selector',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, AutoCompleteModule, Button, DialogModule],
    template: `
        <div class="form-field">
            <label class="block font-medium text-gray-700 mb-1">
                {{ label }}
                <span class="text-red-500" *ngIf="required">*</span>
            </label>
            <div *ngIf="!selectedContact()" class="space-y-3">
                <p-autoComplete
                    [formControl]="searchControl"
                    [suggestions]="filteredContacts()"
                    field="fullName"
                    placeholder="Type to search for existing contacts..."
                    (completeMethod)="searchContacts($event)"
                    (onSelect)="onContactSelected($event)"
                    [dropdown]="true"
                    styleClass="w-full"
                    inputStyleClass="w-full p-3"
                    panelStyleClass="autocomplete-panel"
                    scrollHeight="200px"
                    [minLength]="2"
                    appendTo="body"
                >
                    <ng-template let-contact pTemplate="item">
                        <div class="p-3 hover:bg-gray-50">
                            <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                            <div class="text-sm text-gray-500 mt-1" *ngIf="contact.positionTitle">
                                {{ contact.positionTitle }}
                            </div>
                            <div class="text-xs text-gray-400 mt-1" *ngIf="contact.email">{{ contact.email }}</div>
                        </div>
                    </ng-template>
                </p-autoComplete>
                <div class="text-center">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="openCreateModal()"
                        icon="pi pi-plus"
                        label="Add New Contact"
                        size="small"
                        [disabled]="disabled"
                    />
                </div>
            </div>
            <div *ngIf="selectedContact()" class="selected-item-container">
                <div class="selected-item">
                    <div class="flex justify-between items-start">
                        <div>
                            <div class="font-medium text-gray-900">{{ selectedContact()?.fullName }}</div>
                            <div class="text-sm text-gray-500 mt-1" *ngIf="selectedContact()?.positionTitle">
                                {{ selectedContact()?.positionTitle }}
                            </div>
                            <div class="text-xs text-gray-400 mt-1" *ngIf="selectedContact()?.email">
                                {{ selectedContact()?.email }}
                            </div>
                        </div>
                        <p-button
                            severity="secondary"
                            variant="text"
                            (click)="clearSelection()"
                            icon="pi pi-times"
                            size="small"
                            [disabled]="disabled"
                        />
                    </div>
                </div>
            </div>
        </div>

        <!-- Create Contact Modal -->
        <p-dialog
            [(visible)]="showCreateModal"
            [modal]="true"
            [style]="{ width: '50vw' }"
            [draggable]="false"
            [resizable]="false"
            header="Create New Contact"
            styleClass="p-dialog-header-minimize"
        >
            <form [formGroup]="createForm" class="space-y-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="block font-medium text-gray-700 mb-2"> Full Name * </label>
                        <input
                            pInputText
                            formControlName="fullName"
                            placeholder="Enter full name"
                            class="w-full"
                            [class.ng-invalid]="hasCreateFieldError('fullName')"
                        />
                        <div *ngIf="getCreateFieldError('fullName')" class="error-message">
                            {{ getCreateFieldError('fullName') }}
                        </div>
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2"> Position Title </label>
                        <input
                            pInputText
                            formControlName="positionTitle"
                            placeholder="Job title or role"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2"> Email </label>
                        <input
                            pInputText
                            formControlName="email"
                            type="email"
                            placeholder="contact@example.com"
                            class="w-full"
                            [class.ng-invalid]="hasCreateFieldError('email')"
                        />
                        <div *ngIf="getCreateFieldError('email')" class="error-message">
                            {{ getCreateFieldError('email') }}
                        </div>
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2"> Phone </label>
                        <input pInputText formControlName="phone" placeholder="+1 (555) 123-4567" class="w-full" />
                    </div>
                </div>
            </form>

            <div class="flex justify-end gap-2 mt-6">
                <p-button
                    severity="secondary"
                    variant="outlined"
                    (click)="closeCreateModal()"
                    label="Cancel"
                    size="small"
                />
                <p-button
                    severity="primary"
                    (click)="saveNewContact()"
                    label="Create Contact"
                    size="small"
                    [disabled]="!createForm.valid"
                />
            </div>
        </p-dialog>
    `,
    styles: [
        `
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

            .selected-item-container {
                /* Remove extra spacing */
            }

            .selected-item {
                padding: 0.75rem;
                border: 1px solid #d1d5db;
                border-radius: 0.375rem;
                background: white;
                transition: border-color 0.2s ease;
            }

            .selected-item:hover {
                border-color: #9ca3af;
            }

            .error-message {
                color: #f43f5e;
                font-size: 0.75rem;
                margin-top: 0.25rem;
            }
        `,
    ],
})
export class ContactSelectorComponent implements OnInit, OnDestroy, OnChanges {
    @Input() label: string = 'Contact';
    @Input() required: boolean = false;
    @Input() disabled: boolean = false;
    @Input() initialValue: Partial<ContactResponseDto> | null = null;
    @Output() contactSelected = new EventEmitter<ContactResponseDto>();
    @Output() contactCleared = new EventEmitter<void>();

    private clientRecordsService = inject(ClientRecordsService);
    private fb = inject(FormBuilder);
    private destroy$ = new Subject<void>();

    selectedContact = signal<ContactResponseDto | null>(null);
    allContacts = signal<ContactResponseDto[]>([]);
    filteredContacts = signal<ContactResponseDto[]>([]);

    searchControl = new FormControl('');
    createForm!: FormGroup;
    showCreateModal = false;

    ngOnInit(): void {
        this.setupCreateForm();
        this.loadContacts();
        this.updateDisabledState();

        if (this.initialValue) {
            // If initialValue only has ID, load the full contact
            if (this.initialValue.id && !this.initialValue.fullName) {
                this.loadContactById(this.initialValue.id);
            } else if (this.initialValue.id && this.initialValue.fullName) {
                // We have a full contact object
                this.selectedContact.set(this.initialValue as ContactResponseDto);
            }
        }
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['disabled']) {
            this.updateDisabledState();
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private updateDisabledState(): void {
        if (this.disabled) {
            this.searchControl.disable();
        } else {
            this.searchControl.enable();
        }
    }

    private setupCreateForm(): void {
        this.createForm = this.fb.group({
            fullName: ['', [Validators.required, Validators.maxLength(255)]],
            email: ['', [Validators.email, Validators.maxLength(255)]],
            positionTitle: ['', [Validators.maxLength(255)]],
            phone: ['', [Validators.maxLength(50)]],
        });
    }

    private loadContacts(): void {
        this.clientRecordsService
            .searchContacts('', 50)
            .pipe(takeUntil(this.destroy$))
            .subscribe((contacts: ContactResponseDto[]) => {
                this.allContacts.set(contacts);
            });
    }

    private loadContactById(contactId: string): void {
        this.clientRecordsService
            .getContact(contactId)
            .pipe(takeUntil(this.destroy$))
            .subscribe((contact: ContactResponseDto) => {
                this.selectedContact.set(contact);
            });
    }

    searchContacts(event: any): void {
        const query = event.query || '';

        if (query.length === 0) {
            // For dropdown, show all loaded contacts
            this.filteredContacts.set(this.allContacts());
        } else {
            // For search, get fresh results from server
            this.clientRecordsService
                .searchContacts(query, 15)
                .pipe(takeUntil(this.destroy$))
                .subscribe((contacts: ContactResponseDto[]) => {
                    this.filteredContacts.set(contacts);
                });
        }
    }

    onContactSelected(event: any): void {
        const contact: ContactResponseDto = event.value || event;
        this.selectedContact.set(contact);
        this.contactSelected.emit(contact);
    }

    clearSelection(): void {
        this.selectedContact.set(null);
        this.searchControl.setValue('');
        this.contactCleared.emit();
    }

    openCreateModal(): void {
        this.showCreateModal = true;
        this.createForm.reset();
    }

    closeCreateModal(): void {
        this.showCreateModal = false;
        this.createForm.reset();
    }

    saveNewContact(): void {
        if (this.createForm.valid) {
            const contactData = this.createForm.value;

            this.clientRecordsService
                .createContact(contactData)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (newContact: ContactResponseDto) => {
                        // Update contacts list
                        const currentContacts = this.allContacts();
                        this.allContacts.set([...currentContacts, newContact]);

                        // Select the new contact
                        this.selectedContact.set(newContact);
                        this.contactSelected.emit(newContact);

                        // Close modal
                        this.closeCreateModal();
                    },
                    error: (error) => {
                        console.error('Error creating contact:', error);
                    },
                });
        }
    }

    hasCreateFieldError(fieldName: string): boolean {
        const field = this.createForm.get(fieldName);
        return !!(field && field.invalid && (field.dirty || field.touched));
    }

    getCreateFieldError(fieldName: string): string | null {
        const field = this.createForm.get(fieldName);
        if (field && field.errors && (field.dirty || field.touched)) {
            if (field.errors['required']) {
                return `${fieldName} is required`;
            }
            if (field.errors['maxlength']) {
                return `${fieldName} is too long`;
            }
            if (field.errors['email']) {
                return 'Please enter a valid email address';
            }
        }
        return null;
    }
}

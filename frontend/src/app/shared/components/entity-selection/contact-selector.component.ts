import {
    Component,
    OnInit,
    OnChanges,
    SimpleChanges,
    Input,
    Output,
    EventEmitter,
    inject,
    signal,
    OnDestroy,
    ChangeDetectorRef,
    computed,
} from '@angular/core';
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
            <label class="block text-sm mb-1">
                {{ label }}
                <span *ngIf="required">*</span>
            </label>
            <div *ngIf="!selectedContact()" class="space-y-3">
                <p-autoComplete
                    #autoComplete
                    [formControl]="searchControl"
                    [suggestions]="filteredContacts"
                    optionLabel="fullName"
                    placeholder="Type to search for existing contacts..."
                    (completeMethod)="searchContacts($event)"
                    (onSelect)="onContactSelected($event)"
                    (onClear)="onClear()"
                    (onFocus)="onContactFocus()"
                    [dropdown]="true"
                    styleClass="w-full"
                    inputStyleClass="w-full p-3"
                    panelStyleClass="autocomplete-panel"
                    scrollHeight="200px"
                    [minLength]="0"
                    appendTo="body"
                    [class.border-rose-500]="hasValidationError()"
                >
                    <ng-template let-contact pTemplate="item">
                        <div class="p-3">
                            <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                            <div class="text-sm text-gray-500 mt-1" *ngIf="contact.positionTitle">
                                {{ contact.positionTitle }}
                            </div>
                            <div class="text-xs text-gray-400 mt-1" *ngIf="contact.email">{{ contact.email }}</div>
                        </div>
                    </ng-template>
                </p-autoComplete>
                <div *ngIf="showCreateButton" class="text-center mt-3">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="openCreateModal()"
                        icon="pi pi-plus"
                        label="Add New Contact"
                        size="small"
                        [disabled]="disabled || searchControl.disabled"
                    />
                </div>
            </div>
            <div
                *ngIf="selectedContact()"
                class="flex justify-between items-start border border-gray-200 rounded-md p-3"
            >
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
                    [disabled]="disabled || searchControl.disabled"
                />
            </div>
            <div *ngIf="hasValidationError()" class="text-rose-500 text-sm mt-1">
                {{ getValidationError() }}
            </div>
        </div>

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
                            [class.border-rose-500]="hasCreateFieldError('fullName')"
                        />
                        <div *ngIf="getCreateFieldError('fullName')" class="text-rose-500 text-sm mt-1">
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
                        <label class="block font-medium text-gray-700 mb-2"> Email * </label>
                        <input
                            pInputText
                            formControlName="email"
                            type="email"
                            placeholder="contact@example.com"
                            class="w-full"
                            [class.border-rose-500]="hasCreateFieldError('email')"
                        />
                        <div *ngIf="getCreateFieldError('email')" class="text-rose-500 text-sm mt-1">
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
})
export class ContactSelectorComponent implements OnInit, OnDestroy, OnChanges {
    @Input() label: string = 'Contact';
    @Input() required: boolean = false;
    @Input() disabled: boolean = false;
    @Input() showCreateButton: boolean = true;
    @Input() initialValue: Partial<ContactResponseDto> | null = null;
    @Output() contactSelected = new EventEmitter<ContactResponseDto>();
    @Output() contactCleared = new EventEmitter<void>();
    @Output() validationChange = new EventEmitter<boolean>();

    private clientRecordsService = inject(ClientRecordsService);
    private fb = inject(FormBuilder);
    private cdr = inject(ChangeDetectorRef);
    private destroy$ = new Subject<void>();

    selectedContact = signal<ContactResponseDto | null>(null);
    allContacts = signal<ContactResponseDto[]>([]);
    filteredContacts: ContactResponseDto[] = [];

    searchControl = new FormControl('');
    createForm!: FormGroup;
    showCreateModal = false;
    touched = signal<boolean>(false);

    private loadedContactId: string | null = null;
    private allContactsLoaded = false;

    isValid = computed(() => {
        if (!this.required) return true;
        return !!this.selectedContact();
    });

    hasValidationError = computed(() => {
        return this.required && this.touched() && !this.selectedContact();
    });

    getValidationError(): string {
        if (!this.hasValidationError()) return '';
        return 'Please select a contact from the list or create a new one';
    }

    ngOnInit(): void {
        this.setupCreateForm();
        this.updateDisabledState();
        this.handleInitialValue();
        this.emitValidationChange();
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['initialValue'] && !changes['initialValue'].firstChange) {
            this.handleInitialValue();
        }
        if (changes['disabled']) {
            this.updateDisabledState();
        }
        if (changes['required']) {
            this.emitValidationChange();
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private emitValidationChange(): void {
        this.validationChange.emit(this.isValid());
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
            fullName: ['', [Validators.required]],
            positionTitle: [''],
            email: ['', [Validators.required, Validators.email]],
            phone: [''],
        });
    }

    private handleInitialValue(): void {
        console.log('[ContactSelector] handleInitialValue called with:', this.initialValue);
        if (this.initialValue) {
            if (this.initialValue.fullName) {
                console.log('[ContactSelector] Setting contact directly (has fullName):', this.initialValue);
                this.selectedContact.set(this.initialValue as ContactResponseDto);
            } else if (this.initialValue.id && this.loadedContactId !== this.initialValue.id) {
                console.log('[ContactSelector] Loading contact by ID:', this.initialValue.id);
                this.loadContactById(this.initialValue.id);
            } else {
                console.log('[ContactSelector] Initial value has no fullName and no new ID to load');
            }
        } else {
            console.log('[ContactSelector] No initial value, clearing selection');
            this.selectedContact.set(null);
            this.loadedContactId = null;
        }
        this.emitValidationChange();
    }

    private loadContactById(contactId: string): void {
        console.log('[ContactSelector] loadContactById called with ID:', contactId);
        this.loadedContactId = contactId;
        this.clientRecordsService
            .getContact(contactId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (contact: ContactResponseDto) => {
                    console.log('[ContactSelector] Contact loaded successfully:', contact);
                    this.selectedContact.set(contact);
                    this.contactSelected.emit(contact);
                    this.emitValidationChange();
                },
                error: (error: any) => {
                    console.error('[ContactSelector] Error loading contact:', error);
                    this.selectedContact.set(null);
                    this.emitValidationChange();
                },
            });
    }

    onContactFocus(): void {
        this.touched.set(true);
        this.emitValidationChange();
    }

    searchContacts(event: any): void {
        this.touched.set(true);
        const query = event.query || '';

        if (query.length === 0) {
            if (!this.allContactsLoaded) {
                this.clientRecordsService
                    .getAllContacts()
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (contacts: ContactResponseDto[]) => {
                            this.allContacts.set(contacts);
                            this.filteredContacts = [...contacts];
                            this.allContactsLoaded = true;
                            this.cdr.detectChanges();
                        },
                        error: (error: any) => {
                            console.error('Error loading contacts:', error);
                            this.filteredContacts = [];
                            this.cdr.detectChanges();
                        },
                    });
            } else {
                this.filteredContacts = [...this.allContacts()];
                this.cdr.detectChanges();
            }
        } else {
            if (this.allContactsLoaded) {
                const filtered = this.allContacts().filter(
                    (contact) =>
                        contact.fullName?.toLowerCase().includes(query.toLowerCase()) ||
                        contact.positionTitle?.toLowerCase().includes(query.toLowerCase()) ||
                        contact.email?.toLowerCase().includes(query.toLowerCase()),
                );
                this.filteredContacts = [...filtered];
                this.cdr.detectChanges();
            } else {
                this.clientRecordsService
                    .getAllContacts()
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (contacts: ContactResponseDto[]) => {
                            this.allContacts.set(contacts);
                            this.allContactsLoaded = true;

                            const filtered = contacts.filter(
                                (contact) =>
                                    contact.fullName?.toLowerCase().includes(query.toLowerCase()) ||
                                    contact.positionTitle?.toLowerCase().includes(query.toLowerCase()) ||
                                    contact.email?.toLowerCase().includes(query.toLowerCase()),
                            );
                            this.filteredContacts = [...filtered];
                            this.cdr.detectChanges();
                        },
                        error: (error: any) => {
                            console.error('Error loading contacts:', error);
                            this.filteredContacts = [];
                            this.cdr.detectChanges();
                        },
                    });
            }
        }
    }

    onContactSelected(event: any): void {
        const contact = event.value as ContactResponseDto;
        this.selectedContact.set(contact);
        this.contactSelected.emit(contact);
        this.emitValidationChange();
    }

    onClear(): void {
        this.contactCleared.emit();
        this.emitValidationChange();
    }

    clearSelection(): void {
        this.selectedContact.set(null);
        this.searchControl.setValue('');
        this.contactCleared.emit();
        this.emitValidationChange();
    }

    openCreateModal(): void {
        this.showCreateModal = true;
        this.touched.set(true);
    }

    closeCreateModal(): void {
        this.showCreateModal = false;
        this.createForm.reset();
    }

    saveNewContact(): void {
        if (this.createForm.valid) {
            const formValue = this.createForm.value;
            this.clientRecordsService
                .createContact(formValue)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (contact: ContactResponseDto) => {
                        this.selectedContact.set(contact);
                        this.contactSelected.emit(contact);
                        this.closeCreateModal();
                        this.allContactsLoaded = false; // Reset to reload contacts
                        this.emitValidationChange();
                    },
                    error: (error: any) => {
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
        if (!field || !field.errors || !field.touched) {
            return null;
        }

        if (field.errors['required']) {
            return `${fieldName} is required`;
        }
        if (field.errors['email']) {
            return 'Enter a valid email';
        }

        return 'Invalid field';
    }

    markAsTouched(): void {
        this.touched.set(true);
        this.emitValidationChange();
    }
}

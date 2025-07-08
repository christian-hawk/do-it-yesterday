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
                        [disabled]="disabled"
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
                    [disabled]="disabled"
                />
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
})
export class ContactSelectorComponent implements OnInit, OnDestroy, OnChanges {
    @Input() label: string = 'Contact';
    @Input() required: boolean = false;
    @Input() disabled: boolean = false;
    @Input() showCreateButton: boolean = true;
    @Input() initialValue: Partial<ContactResponseDto> | null = null;
    @Output() contactSelected = new EventEmitter<ContactResponseDto>();
    @Output() contactCleared = new EventEmitter<void>();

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

    private loadedContactId: string | null = null;
    private allContactsLoaded = false;

    ngOnInit(): void {
        this.setupCreateForm();
        this.updateDisabledState();
        this.handleInitialValue();
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['disabled']) {
            this.updateDisabledState();
        }
        if (changes['initialValue'] && !changes['initialValue'].firstChange) {
            this.handleInitialValue();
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

    private handleInitialValue(): void {
        if (this.initialValue) {
            if (this.initialValue.fullName) {
                this.selectedContact.set(this.initialValue as ContactResponseDto);
            } else if (this.initialValue.id && this.loadedContactId !== this.initialValue.id) {
                this.loadContactById(this.initialValue.id);
            }
        } else {
            this.selectedContact.set(null);
            this.loadedContactId = null;
        }
    }

    private loadContactById(contactId: string): void {
        this.loadedContactId = contactId;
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
            if (!this.allContactsLoaded) {
                this.clientRecordsService
                    .searchContacts('', 50)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (contacts: ContactResponseDto[]) => {
                            this.allContacts.set(contacts);
                            this.filteredContacts = [...contacts];
                            this.allContactsLoaded = true;
                            this.cdr.detectChanges();
                        },
                        error: (error) => {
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
            this.clientRecordsService
                .searchContacts(query, 15)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (contacts: ContactResponseDto[]) => {
                        this.filteredContacts = [...contacts];
                        this.cdr.detectChanges();
                    },
                    error: (error) => {
                        console.error('Error searching contacts:', error);
                        this.filteredContacts = [];
                        this.cdr.detectChanges();
                    },
                });
        }
    }

    onContactSelected(event: any): void {
        const contact: ContactResponseDto = event.value || event;
        this.selectedContact.set(contact);
        this.contactSelected.emit(contact);
    }

    onClear(): void {
        this.filteredContacts = [];
    }

    clearSelection(): void {
        this.selectedContact.set(null);
        this.searchControl.setValue('');
        this.filteredContacts = [];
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
                        const currentContacts = this.allContacts();
                        this.allContacts.set([...currentContacts, newContact]);
                        this.selectedContact.set(newContact);
                        this.contactSelected.emit(newContact);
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

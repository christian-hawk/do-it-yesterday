import { Component, OnInit, OnDestroy, inject, signal, input, output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { Button } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';
import { ClientRecordsService } from '../../../core/services/client-records.service';
import { ContactFormComponent } from '../contact-form/contact-form.component';
import { ContactWithRole } from '../../interfaces/contact.interface';
import { ContactResponseDto } from '@qc/shared';

@Component({
    selector: 'qc-organization-contacts-manager',
    standalone: true,
    imports: [CommonModule, FormsModule, InputTextModule, Button, DialogModule, DropdownModule, ContactFormComponent],
    template: `
        <div>
            <div class="flex justify-between items-center mb-3">
                <label class="block text-sm mb-1">Contacts</label>
                <p-button
                    severity="secondary"
                    variant="outlined"
                    size="small"
                    icon="pi pi-plus"
                    label="Add Contact"
                    (click)="showAddContactDialog()"
                />
            </div>

            <div *ngIf="contacts().length > 0" class="space-y-2">
                <div
                    *ngFor="let contact of contacts()"
                    class="flex items-center justify-between p-3 bg-gray-50 border border-gray-100"
                >
                    <div class="flex-1">
                        <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                        <div class="text-sm text-gray-500">{{ contact.email }}</div>
                        <div *ngIf="contact.roleDescription" class="text-sm text-blue-600">
                            {{ contact.roleDescription }}
                        </div>
                        <div *ngIf="contact.context" class="text-sm opacity-50">
                            {{ contact.context }}
                        </div>
                    </div>
                    <div class="flex items-center space-x-2">
                        <p-button
                            severity="secondary"
                            variant="text"
                            size="small"
                            icon="pi pi-pencil"
                            (click)="editContact(contact)"
                        />
                        <p-button
                            severity="danger"
                            variant="text"
                            size="small"
                            icon="pi pi-trash"
                            (click)="removeContact(contact.id)"
                        />
                    </div>
                </div>
            </div>

            <div
                *ngIf="contacts().length === 0"
                class="text-center py-8 text-gray-500 border border-gray-200 bg-gray-50 rounded-lg"
            >
                No contacts assigned to this organization yet.
            </div>

            <p-dialog
                header="Add Contact to Organization"
                [(visible)]="showAddDialog"
                [modal]="true"
                [style]="{ width: '50vw' }"
                [closable]="true"
            >
                <div class="space-y-4">
                    <!-- Contact Selection/Creation -->
                    <div *ngIf="!showCreateForm" class="space-y-4">
                        <div>
                            <label class="block text-sm font-medium mb-2">Select Contact *</label>
                            <p-dropdown
                                [options]="availableContacts"
                                [(ngModel)]="selectedContact"
                                optionLabel="fullName"
                                placeholder="Select a contact..."
                                [showClear]="true"
                                [filter]="true"
                                filterBy="fullName"
                                styleClass="w-full"
                                (onShow)="loadAvailableContacts()"
                            >
                                <ng-template let-contact pTemplate="item">
                                    <div class="p-2">
                                        <div class="font-medium">{{ contact.fullName }}</div>
                                        <div class="text-sm text-gray-500" *ngIf="contact.email">
                                            {{ contact.email }}
                                        </div>
                                    </div>
                                </ng-template>
                            </p-dropdown>
                        </div>

                        <div class="text-center">
                            <p-button
                                severity="secondary"
                                variant="outlined"
                                (click)="showCreateContactForm()"
                                icon="pi pi-plus"
                                label="Add New Contact"
                                size="small"
                            />
                        </div>
                    </div>

                    <!-- Create New Contact Form -->
                    <div *ngIf="showCreateForm" class="space-y-4">
                        <div class="flex items-center justify-between mb-4">
                            <h4 class="text-lg font-medium">Create New Contact</h4>
                            <p-button
                                severity="secondary"
                                variant="text"
                                (click)="hideCreateContactForm()"
                                icon="pi pi-times"
                                size="small"
                            />
                        </div>

                        <qc-contact-form
                            [config]="{ showRoleFields: false, showContextField: false }"
                            [showButtons]="false"
                            #contactForm
                        />
                    </div>

                    <!-- Role and Context (always shown) -->
                    <div class="space-y-4">
                        <div>
                            <label class="block text-sm font-medium mb-2">Role Description</label>
                            <input
                                pInputText
                                [(ngModel)]="newContactRole"
                                placeholder="Enter role description"
                                class="w-full"
                            />
                        </div>

                        <div>
                            <label class="block text-sm font-medium mb-2">Context</label>
                            <input
                                pInputText
                                [(ngModel)]="newContactContext"
                                placeholder="Enter context"
                                class="w-full"
                            />
                        </div>
                    </div>
                </div>

                <!-- Buttons always at the bottom -->
                <div class="flex justify-end gap-2 mt-6">
                    <p-button
                        label="Cancel"
                        severity="secondary"
                        [outlined]="true"
                        [disabled]="saving"
                        (click)="cancelAddContact()"
                    />
                    <p-button
                        *ngIf="!showCreateForm"
                        label="Add Contact"
                        [disabled]="!selectedContact || saving"
                        (click)="addContact()"
                    />
                    <p-button
                        *ngIf="showCreateForm"
                        label="Save Contact"
                        [disabled]="!isCreateFormValid() || saving"
                        (click)="saveNewContact()"
                    />
                </div>
            </p-dialog>

            <!-- Edit Contact Dialog -->
            <p-dialog
                header="Edit Contact Role"
                [(visible)]="showEditDialog"
                [modal]="true"
                [style]="{ width: '50vw' }"
                [closable]="true"
            >
                <div class="space-y-4" *ngIf="editingContact">
                    <div class="p-4 bg-gray-50 rounded">
                        <div class="font-medium">{{ editingContact.fullName }}</div>
                        <div class="text-sm text-gray-500">{{ editingContact.email }}</div>
                    </div>

                    <div>
                        <label class="block text-sm font-medium mb-2">Role Description</label>
                        <input
                            pInputText
                            [(ngModel)]="editContactRole"
                            placeholder="Enter role description"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block text-sm font-medium mb-2">Context</label>
                        <input pInputText [(ngModel)]="editContactContext" placeholder="Enter context" class="w-full" />
                    </div>
                </div>

                <div class="flex justify-end gap-2 mt-6">
                    <p-button label="Cancel" severity="secondary" [outlined]="true" (click)="cancelEditContact()" />
                    <p-button label="Update Contact" (click)="updateContact()" />
                </div>
            </p-dialog>
        </div>
    `,
})
export class OrganizationContactsManagerComponent implements OnInit, OnDestroy {
    private clientRecordsService = inject(ClientRecordsService);
    private destroy$ = new Subject<void>();

    organizationId = input<string>();
    contacts = input<ContactWithRole[]>([]);
    isEditMode = input<boolean>(false);

    contactsUpdated = output<void>();
    contactAdded = output<ContactWithRole>();
    contactRemoved = output<string>();
    contactRoleUpdated = output<{ contactId: string; role: string; context: string }>();

    @ViewChild('contactForm') contactForm!: ContactFormComponent;

    showAddDialog = false;
    showEditDialog = false;
    showCreateForm = false;
    saving = false;
    selectedContact: ContactResponseDto | null = null;
    editingContact: ContactWithRole | null = null;
    availableContacts: ContactResponseDto[] = [];

    newContactRole = '';
    newContactContext = '';
    editContactRole = '';
    editContactContext = '';

    ngOnInit() {
        // Component initialization
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    showAddContactDialog() {
        this.showAddDialog = true;
        this.showCreateForm = false;
        this.selectedContact = null;
        this.newContactRole = '';
        this.newContactContext = '';
        this.loadAvailableContacts();
    }

    showCreateContactForm() {
        this.showCreateForm = true;
    }

    hideCreateContactForm() {
        this.showCreateForm = false;
    }

    loadAvailableContacts() {
        this.clientRecordsService
            .getAllContacts()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (contacts) => {
                    this.availableContacts = contacts || [];
                },
                error: (error) => {
                    console.error('Error loading contacts:', error);
                    this.availableContacts = [];
                },
            });
    }

    onContactCreated(contact: ContactWithRole) {
        // ContactForm already created the contact, now create entity_contact
        this.selectedContact = contact as ContactResponseDto;
        this.createEntityContact(contact.id!);
    }

    addContact() {
        if (this.selectedContact && !this.saving) {
            this.saving = true;
            // Create entity_contact with existing contact
            this.createEntityContact(this.selectedContact.id);
        }
    }

    private createEntityContact(contactId: string) {
        const contactWithRole: ContactWithRole = {
            id: contactId,
            fullName: this.selectedContact?.fullName || '',
            email: this.selectedContact?.email || '',
            positionTitle: this.selectedContact?.positionTitle || '',
            phone: this.selectedContact?.phone || '',
            roleDescription: this.newContactRole,
            context: this.newContactContext,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        // Check if organization exists (has ID)
        const orgId = this.organizationId();
        if (orgId) {
            // Organization exists - create entity_contact in database
            this.clientRecordsService
                .addContactToOrganization(orgId, contactId, this.newContactRole, this.newContactContext)
                .pipe(
                    takeUntil(this.destroy$),
                    finalize(() => {
                        this.saving = false;
                    }),
                )
                .subscribe({
                    next: () => {
                        this.contactAdded.emit(contactWithRole);
                        this.cancelAddContact();
                        console.log('Contact successfully added to existing organization');
                    },
                    error: (error) => {
                        console.error('Error adding contact to organization:', error);
                    },
                });
        } else {
            // Organization doesn't exist yet - just emit contact for temporary storage
            this.saving = false;
            this.contactAdded.emit(contactWithRole);
            this.cancelAddContact();
            console.log('Contact added to form data (organization will be created later)');
        }
    }

    cancelAddContact() {
        this.showAddDialog = false;
        this.showCreateForm = false;
        this.selectedContact = null;
        this.newContactRole = '';
        this.newContactContext = '';
    }

    editContact(contact: ContactWithRole) {
        this.editingContact = contact;
        this.editContactRole = contact.roleDescription || '';
        this.editContactContext = contact.context || '';
        this.showEditDialog = true;
    }

    updateContact() {
        if (this.editingContact) {
            this.contactRoleUpdated.emit({
                contactId: this.editingContact.id,
                role: this.editContactRole,
                context: this.editContactContext,
            });
            this.cancelEditContact();
        }
    }

    cancelEditContact() {
        this.showEditDialog = false;
        this.editingContact = null;
        this.editContactRole = '';
        this.editContactContext = '';
    }

    removeContact(contactId: string) {
        this.contactRemoved.emit(contactId);
    }

    isCreateFormValid(): boolean {
        if (!this.contactForm) return false;
        return this.contactForm.form.valid;
    }

    saveNewContact() {
        if (!this.contactForm || !this.contactForm.form.valid || this.saving) return;

        this.saving = true;
        const formData = this.contactForm.form.value;

        // Create the contact first
        this.clientRecordsService
            .createContact({
                fullName: formData.fullName,
                email: formData.email,
                positionTitle: formData.positionTitle || '',
                phone: formData.phone || '',
            })
            .pipe(
                takeUntil(this.destroy$),
                finalize(() => {
                    this.saving = false;
                }),
            )
            .subscribe({
                next: (createdContact: ContactResponseDto) => {
                    // Now create the entity_contact relationship
                    this.selectedContact = createdContact;
                    this.createEntityContact(createdContact.id);
                },
                error: (error) => {
                    console.error('Error creating contact:', error);
                },
            });
    }
}

import { Component, OnInit, inject, signal, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { Button } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ClientRecordsService } from '../../../core/services/client-records.service';
import { ContactSelectorWrapperComponent } from '../contact-selector-wrapper/contact-selector-wrapper.component';
import { ContactWithRole, ContactSelectorConfig } from '../../interfaces/contact.interface';

@Component({
    selector: 'qc-organization-contacts-manager',
    standalone: true,
    imports: [CommonModule, FormsModule, InputTextModule, Button, DialogModule, ContactSelectorWrapperComponent],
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
                        <div *ngIf="contact.context" class="text-sm text-gray-600">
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

            <div *ngIf="contacts().length === 0" class="text-center py-8 text-gray-500">
                No contacts assigned to this organization yet.
            </div>

            <!-- Add Contact Dialog -->
            <p-dialog
                header="Add Contact to Organization"
                [(visible)]="showAddDialog"
                [modal]="true"
                [style]="{ width: '50vw' }"
                [closable]="true"
            >
                <div class="space-y-4">
                    <qc-contact-selector-wrapper
                        [selectorConfig]="contactSelectorConfig"
                        (contactSelected)="onContactSelected($event)"
                    />
                    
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
                
                <div class="flex justify-end gap-2 mt-6">
                    <p-button
                        label="Cancel"
                        severity="secondary"
                        [outlined]="true"
                        (click)="cancelAddContact()"
                    />
                    <p-button
                        label="Add Contact"
                        [disabled]="!selectedContact"
                        (click)="addContact()"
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
                        <input
                            pInputText
                            [(ngModel)]="editContactContext"
                            placeholder="Enter context"
                            class="w-full"
                        />
                    </div>
                </div>
                
                <div class="flex justify-end gap-2 mt-6">
                    <p-button
                        label="Cancel"
                        severity="secondary"
                        [outlined]="true"
                        (click)="cancelEditContact()"
                    />
                    <p-button
                        label="Update Contact"
                        (click)="updateContact()"
                    />
                </div>
            </p-dialog>
        </div>
    `,
})
export class OrganizationContactsManagerComponent implements OnInit {
    private clientRecordsService = inject(ClientRecordsService);
    private destroy$ = new Subject<void>();

    organizationId = input<string>();
    contacts = input<ContactWithRole[]>([]);
    isEditMode = input<boolean>(false);

    contactsUpdated = output<void>();
    contactAdded = output<ContactWithRole>();
    contactRemoved = output<string>();
    contactRoleUpdated = output<{ contactId: string; role: string; context: string }>();

    showAddDialog = false;
    showEditDialog = false;
    selectedContact: any = null;
    editingContact: ContactWithRole | null = null;
    
    newContactRole = '';
    newContactContext = '';
    editContactRole = '';
    editContactContext = '';

    contactSelectorConfig: ContactSelectorConfig = {
        showCreateButton: true,
        label: 'Select Contact',
        placeholder: 'Select a contact to add to this organization',
        disabled: false,
        required: true
    };

    ngOnInit() {
        // Component initialization
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    showAddContactDialog() {
        this.showAddDialog = true;
        this.selectedContact = null;
        this.newContactRole = '';
        this.newContactContext = '';
    }

    onContactSelected(contact: any) {
        this.selectedContact = contact;
    }

    addContact() {
        if (this.selectedContact) {
            const contactWithRole: ContactWithRole = {
                ...this.selectedContact,
                roleDescription: this.newContactRole,
                context: this.newContactContext
            };
            
            this.contactAdded.emit(contactWithRole);
            this.cancelAddContact();
        }
    }

    cancelAddContact() {
        this.showAddDialog = false;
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
                context: this.editContactContext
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
} 
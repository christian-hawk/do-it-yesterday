import { Component, OnInit, inject, signal, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { Button } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { ContactSelectorWrapperComponent } from '@/app/shared/components/contact-selector-wrapper/contact-selector-wrapper.component';
import { ContactWithRole, ContactSelectorConfig } from '@/app/shared/interfaces/contact.interface';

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
                            (click)="editContactRole(contact)"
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
                class="text-gray-500 text-center py-4 border-2 border-dashed border-gray-300 rounded-lg"
            >
                No contacts assigned to this organization
            </div>
        </div>

        <p-dialog
            [(visible)]="showContactDialog"
            header="Add Contact"
            [modal]="true"
            [closable]="true"
            styleClass="w-full max-w-md"
        >
            <qc-contact-selector-wrapper
                [selectorConfig]="selectorConfig()"
                [showCreateButton]="true"
                [showRoleContextFields]="true"
                [useInlineMode]="true"
                (contactSelected)="onContactSelected($event)"
            />
        </p-dialog>

        <p-dialog
            [(visible)]="showEditRoleDialog"
            header="Edit Contact Role"
            [modal]="true"
            [closable]="true"
            styleClass="w-full max-w-md"
        >
            <div class="space-y-4">
                <div *ngIf="editingContact()">
                    <div class="mb-4">
                        <div class="font-medium text-gray-900">{{ editingContact()?.fullName }}</div>
                        <div class="text-sm text-gray-500">{{ editingContact()?.email }}</div>
                    </div>

                    <div>
                        <label class="block text-sm mb-1">Role Description</label>
                        <input
                            pInputText
                            [(ngModel)]="editContactRoleValue"
                            placeholder="Enter role description"
                            class="w-full"
                        />
                    </div>

                    <div class="mt-4">
                        <label class="block text-sm mb-1">Context</label>
                        <input
                            pInputText
                            [(ngModel)]="editContactContextValue"
                            placeholder="Enter context"
                            class="w-full"
                        />
                    </div>
                </div>
            </div>

            <div class="flex justify-end space-x-2 mt-6">
                <p-button
                    severity="secondary"
                    variant="outlined"
                    (click)="closeEditRoleDialog()"
                    label="Cancel"
                    size="small"
                />
                <p-button severity="primary" (click)="updateContactRole()" label="Update Role" size="small" />
            </div>
        </p-dialog>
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

    showContactDialog = signal<boolean>(false);
    showEditRoleDialog = signal<boolean>(false);
    editingContact = signal<ContactWithRole | null>(null);
    editContactRoleValue = '';
    editContactContextValue = '';

    selectorConfig = signal<ContactSelectorConfig>({
        showCreateButton: false,
        label: 'Search for existing contact',
    });

    ngOnInit(): void {
        // Component initialization complete
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    showAddContactDialog(): void {
        this.showContactDialog.set(true);
    }

    onContactSelected(result: any): void {
        const { contact, roleDescription, context } = result;
        this.addContactToOrganization(contact, roleDescription, context);
        this.showContactDialog.set(false);
    }

    private addContactToOrganization(contact: ContactWithRole, roleDescription: string, context: string): void {
        const orgId = this.organizationId();
        if (orgId && this.isEditMode()) {
            this.clientRecordsService
                .addContactToOrganization(orgId, contact.id, roleDescription, context)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.contactsUpdated.emit();
                    },
                    error: (error) => {
                        console.error('Error adding contact to organization:', error);
                    },
                });
        } else {
            const contactWithRole: ContactWithRole = {
                ...contact,
                roleDescription,
                context,
            };
            this.contactAdded.emit(contactWithRole);
        }
    }

    removeContact(contactId: string): void {
        const orgId = this.organizationId();
        if (orgId && this.isEditMode()) {
            this.clientRecordsService
                .removeContactFromOrganization(orgId, contactId)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.contactsUpdated.emit();
                    },
                    error: (error) => {
                        console.error('Error removing contact from organization:', error);
                    },
                });
        } else {
            this.contactRemoved.emit(contactId);
        }
    }

    editContactRole(contact: ContactWithRole): void {
        this.editingContact.set(contact);
        this.editContactRoleValue = contact.roleDescription || '';
        this.editContactContextValue = contact.context || '';
        this.showEditRoleDialog.set(true);
    }

    closeEditRoleDialog(): void {
        this.showEditRoleDialog.set(false);
        this.editingContact.set(null);
        this.editContactRoleValue = '';
        this.editContactContextValue = '';
    }

    updateContactRole(): void {
        const contact = this.editingContact();
        if (!contact) {
            return;
        }

        const orgId = this.organizationId();
        if (orgId && this.isEditMode()) {
            this.clientRecordsService
                .updateOrganizationContactRole(
                    orgId,
                    contact.id,
                    this.editContactRoleValue,
                    this.editContactContextValue,
                )
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.contactsUpdated.emit();
                        this.closeEditRoleDialog();
                    },
                    error: (error) => {
                        console.error('Error updating contact role:', error);
                    },
                });
        } else {
            this.contactRoleUpdated.emit({
                contactId: contact.id,
                role: this.editContactRoleValue,
                context: this.editContactContextValue,
            });
            this.closeEditRoleDialog();
        }
    }
}

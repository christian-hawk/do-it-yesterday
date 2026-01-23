import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Dialog } from '@angular/cdk/dialog';
import { Button } from 'primeng/button';

import { ContactWithRole } from '../../interfaces/contact.interface';
import {
    AddContactToOrganizationDialogComponent,
    ContactToOrganizationData,
} from '../dialogs/add-contact-to-organization-dialog.component';

@Component({
    selector: 'qc-warehouse-contacts-manager',
    standalone: true,
    imports: [CommonModule, Button],
    template: `
        <div>
            <div class="flex justify-between items-center mb-3">
                <label class="block text-sm mb-1">Warehouse Contacts</label>
                <p-button
                    severity="secondary"
                    variant="outlined"
                    size="small"
                    icon="pi pi-plus"
                    label="Add Contact"
                    [disabled]="disabled()"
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
                            [disabled]="disabled()"
                            (click)="editContact(contact)"
                            title="Edit contact"
                        />
                        <p-button
                            severity="danger"
                            variant="text"
                            size="small"
                            icon="pi pi-trash"
                            [disabled]="disabled()"
                            (click)="removeContact(contact.id)"
                            title="Remove contact"
                        />
                    </div>
                </div>
            </div>

            <div
                *ngIf="contacts().length === 0"
                class="text-center py-8 text-gray-500 border border-gray-200 bg-gray-50 rounded-lg"
            >
                No contacts assigned to this warehouse yet.
            </div>
        </div>
    `,
})
export class WarehouseContactsManagerComponent {
    private dialog = inject(Dialog);

    contacts = input<ContactWithRole[]>([]);
    disabled = input<boolean>(false);

    contactAdded = output<ContactWithRole>();
    contactRemoved = output<string>();

    showAddContactDialog() {
        this.openContactDialog();
    }

    editContact(contact: ContactWithRole) {
        this.openContactDialog(contact);
    }

    private openContactDialog(contactToEdit?: ContactWithRole) {
        const dialogRef = this.dialog.open(AddContactToOrganizationDialogComponent);
        const componentInstance = dialogRef.componentInstance! as AddContactToOrganizationDialogComponent;

        componentInstance.deferSave = true;

        componentInstance.setDialogLabels({
            headerTitle: 'Add Contact to Warehouse',
            primaryButtonLabel: 'Add Contact',
        });

        if (contactToEdit) {
            componentInstance.setEditMode(contactToEdit);
        }

        componentInstance.contactAdded.subscribe((contactData: ContactToOrganizationData) => {
            const contactWithRole: ContactWithRole = {
                ...contactData.contact,
                roleDescription: contactData.roleDescription,
                context: contactData.context,
            };

            this.contactAdded.emit(contactWithRole);
        });
    }

    removeContact(contactId: string) {
        this.contactRemoved.emit(contactId);
    }
}

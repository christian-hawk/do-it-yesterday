import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogBaseComponent } from '@/app/core/components';
import { ContactSelectorComponent } from '../entity-selection/contact-selector.component';
import { ContactFormComponent } from '../contact-form/contact-form.component';
import { ContactResponseDto } from '@qc/shared/dto';
import { ContactWithRole } from '../../interfaces/contact.interface';
import { Button } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';

export interface ContactToOrganizationData {
    contact: ContactResponseDto;
    roleDescription: string;
    context: string;
}

@Component({
    selector: 'qc-add-contact-to-organization-dialog',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ContactSelectorComponent,
        ContactFormComponent,
        Button,
        DropdownModule,
        InputTextModule,
    ],
    template: `
        <div class="dialog-container">
            <div class="dialog-header">
                <h2 class="text-xl font-semibold text-gray-900">Add Contact to Organization</h2>
                <button type="button" class="p-2 hover:bg-gray-100 rounded-lg" (click)="close()">
                    <i class="pi pi-times text-gray-400"></i>
                </button>
            </div>

            <div class="dialog-content">
                <div *ngIf="!showCreateForm" class="space-y-4">
                    <!-- Contact Selection -->
                    <div>
                        <qc-contact-selector
                            label="Contact"
                            [required]="true"
                            [showCreateButton]="false"
                            [initialValue]="selectedContact"
                            (contactSelected)="onContactSelected($event)"
                        />
                    </div>

                    <div class="text-center">
                        <button
                            type="button"
                            class="text-blue-600 hover:text-blue-800 underline"
                            (click)="showCreateNewContact()"
                        >
                            Or create a new contact
                        </button>
                    </div>

                    <!-- Role and Context Fields -->
                    <div *ngIf="selectedContact">
                        <div class="bg-gray-50 p-4 rounded-lg">
                            <div class="mb-2">
                                <strong>{{ selectedContact.fullName }}</strong>
                            </div>
                            <div class="text-sm text-gray-600 mb-4">{{ selectedContact.email }}</div>

                            <div class="space-y-4">
                                <div>
                                    <label class="block text-sm font-medium mb-1">Role Description</label>
                                    <input
                                        pInputText
                                        [(ngModel)]="roleDescription"
                                        placeholder="Enter role description"
                                        class="w-full"
                                    />
                                </div>

                                <div>
                                    <label class="block text-sm font-medium mb-1">Context</label>
                                    <input
                                        pInputText
                                        [(ngModel)]="context"
                                        placeholder="Enter context"
                                        class="w-full"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Create New Contact Form -->
                <div *ngIf="showCreateForm" class="space-y-4">
                    <div class="flex items-center justify-between mb-4">
                        <h3 class="text-lg font-medium">Create New Contact</h3>
                        <button type="button" class="text-gray-400 hover:text-gray-600" (click)="cancelCreateContact()">
                            <i class="pi pi-times"></i>
                        </button>
                    </div>

                    <qc-contact-form (save)="onContactCreated($event)" (cancel)="cancelCreateContact()" />
                </div>
            </div>

            <div *ngIf="!showCreateForm" class="dialog-footer">
                <p-button label="Cancel" severity="secondary" variant="outlined" (onClick)="close()" />
                <p-button
                    label="Add Contact"
                    severity="primary"
                    (onClick)="addContact()"
                    [disabled]="!selectedContact"
                />
            </div>
        </div>
    `,
    styles: [
        `
            .dialog-container {
                width: 500px;
                max-width: 90vw;
                background: white;
                border-radius: 8px;
                box-shadow:
                    0 20px 25px -5px rgba(0, 0, 0, 0.1),
                    0 10px 10px -5px rgba(0, 0, 0, 0.04);
            }

            .dialog-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 1.5rem;
                border-bottom: 1px solid #e5e7eb;
            }

            .dialog-content {
                padding: 1.5rem;
                max-height: 70vh;
                overflow-y: auto;
            }

            .dialog-footer {
                display: flex;
                justify-content: flex-end;
                gap: 0.5rem;
                padding: 1.5rem;
                border-top: 1px solid #e5e7eb;
            }
        `,
    ],
})
export class AddContactToOrganizationDialogComponent extends DialogBaseComponent implements OnInit {
    @Output() contactAdded = new EventEmitter<ContactToOrganizationData>();

    selectedContact: ContactResponseDto | null = null;
    roleDescription = '';
    context = '';
    showCreateForm = false;

    constructor() {
        super();
    }

    ngOnInit(): void {
        // Component initialization
    }

    onContactSelected(contact: ContactResponseDto): void {
        this.selectedContact = contact;
    }

    showCreateNewContact(): void {
        this.showCreateForm = true;
    }

    cancelCreateContact(): void {
        this.showCreateForm = false;
    }

    onContactCreated(contactWithRole: ContactWithRole): void {
        this.selectedContact = contactWithRole;
        this.roleDescription = contactWithRole.roleDescription || '';
        this.context = contactWithRole.context || '';
        this.showCreateForm = false;
    }

    addContact(): void {
        if (this.selectedContact) {
            const contactData: ContactToOrganizationData = {
                contact: this.selectedContact,
                roleDescription: this.roleDescription,
                context: this.context,
            };

            this.contactAdded.emit(contactData);
            this.close(true);
        }
    }
}

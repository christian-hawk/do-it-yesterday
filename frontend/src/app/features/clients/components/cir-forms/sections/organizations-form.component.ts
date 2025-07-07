import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormGroup, Validators, FormControl } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { Button } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { ContactSelectorComponent } from '../../../../../shared/components/entity-selection';
import { Subject, forkJoin, of } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { OrganizationType } from '@qc/shared/enums';
import { ContactResponseDto } from '@qc/shared';

enum OrganizationFormMode {
    SEARCH = 'search',
    CREATE = 'create',
    DISPLAY = 'display',
}

interface OrganizationOption {
    id: string;
    organizationName: string;
    organizationType: string;
    address?: string;
    hasDel?: boolean;
    delNumber?: string;
    hasNhpSiteLicence?: boolean;
    nhpSiteLicence?: string;
    hasMdel?: boolean;
    mdelNumber?: string;
    hasDealersLicence?: boolean;
    dealersLicence?: string;
    notes?: string;
    contacts?: ContactWithRole[];
}

interface ContactWithRole extends ContactResponseDto {
    roleDescription?: string;
    context?: string;
}

@Component({
    selector: 'qc-organizations-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        FormsModule,
        InputTextModule,
        TextareaModule,
        AutoCompleteModule,
        Button,
        CardModule,
        DropdownModule,
        CheckboxModule,
        DialogModule,
        ContactSelectorComponent,
    ],
    template: `
        <div class="space-y-6">
            <div *ngIf="mode() === 'search'" class="space-y-6">
                <div class="space-y-3">
                    <div class="relative">
                        <p-autoComplete
                            [formControl]="searchControl"
                            [suggestions]="filteredOrganizations()"
                            field="organizationName"
                            placeholder="Type to search for existing organizations..."
                            (completeMethod)="searchOrganizations($event)"
                            (onSelect)="onOrganizationSelected($event)"
                            [dropdown]="true"
                            styleClass="w-full"
                            inputStyleClass="w-full p-3"
                            panelStyleClass="autocomplete-panel"
                            scrollHeight="200px"
                            [minLength]="2"
                            appendTo="body"
                        >
                            <ng-template let-organization pTemplate="item">
                                <div class="p-3 hover:bg-gray-50">
                                    <div class="font-medium text-gray-900">{{ organization.organizationName }}</div>
                                    <div class="text-sm text-gray-500 mt-1">{{ organization.organizationType }}</div>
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
                        label="Add New Organization"
                        size="small"
                    />
                </div>
            </div>

            <div *ngIf="mode() === 'display'" class="space-y-4">
                <div class="mb-4 flex justify-between items-center">
                    <h3 class="text-lg font-semibold text-gray-800">{{ selectedOrganization()?.organizationName }}</h3>
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="openEditModal()"
                        icon="pi pi-pencil"
                        label="Edit Organization"
                        size="small"
                    />
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Organization Type</label>
                        <div class="text-gray-900">{{ selectedOrganization()?.organizationType }}</div>
                    </div>

                    <div *ngIf="selectedOrganization()?.address" class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2">Address</label>
                        <div class="text-gray-900">{{ selectedOrganization()?.address }}</div>
                    </div>

                    <!-- Facility Licences Display -->
                    <div
                        *ngIf="
                            selectedOrganization()?.delNumber ||
                            selectedOrganization()?.nhpSiteLicence ||
                            selectedOrganization()?.mdelNumber ||
                            selectedOrganization()?.dealersLicence
                        "
                        class="md:col-span-2"
                    >
                        <label class="block font-medium text-gray-700 mb-2">Facility Licences</label>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div *ngIf="selectedOrganization()?.delNumber">
                                <label class="block font-medium text-gray-700 mb-2">DEL Number</label>
                                <div class="text-gray-900">{{ selectedOrganization()?.delNumber }}</div>
                            </div>

                            <div *ngIf="selectedOrganization()?.nhpSiteLicence">
                                <label class="block font-medium text-gray-700 mb-2">NHP Site Licence</label>
                                <div class="text-gray-900">{{ selectedOrganization()?.nhpSiteLicence }}</div>
                            </div>

                            <div *ngIf="selectedOrganization()?.mdelNumber">
                                <label class="block font-medium text-gray-700 mb-2">MDEL Number</label>
                                <div class="text-gray-900">{{ selectedOrganization()?.mdelNumber }}</div>
                            </div>

                            <div *ngIf="selectedOrganization()?.dealersLicence">
                                <label class="block font-medium text-gray-700 mb-2">Dealer's Licence</label>
                                <div class="text-gray-900">{{ selectedOrganization()?.dealersLicence }}</div>
                            </div>
                        </div>
                    </div>

                    <!-- Contacts Display (Read-only) -->
                    <div *ngIf="organizationContacts().length > 0" class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-3">Contacts</label>

                        <div class="space-y-2">
                            <div *ngFor="let contact of organizationContacts()" class="p-3 bg-gray-50 rounded-lg">
                                <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                                <div class="text-sm text-gray-500">{{ contact.email }}</div>
                                <div *ngIf="contact.roleDescription" class="text-sm text-blue-600">
                                    {{ contact.roleDescription }}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div *ngIf="selectedOrganization()?.notes" class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2">Notes</label>
                        <div class="text-gray-900">{{ selectedOrganization()?.notes }}</div>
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
                        <div>
                            <label class="block font-medium text-gray-700 mb-2">Organization Name *</label>
                            <input
                                pInputText
                                formControlName="organizationName"
                                placeholder="Enter organization name"
                                class="w-full"
                                [class.border-red-500]="hasFieldError('organizationName')"
                            />
                            <div *ngIf="hasFieldError('organizationName')" class="error-message">
                                {{ getFieldError('organizationName') }}
                            </div>
                        </div>

                        <div>
                            <label class="block font-medium text-gray-700 mb-2">Organization Type *</label>
                            <p-dropdown
                                formControlName="organizationType"
                                [options]="organizationTypes"
                                placeholder="Select type"
                                optionLabel="label"
                                optionValue="value"
                                styleClass="w-full"
                                [class.border-red-500]="hasFieldError('organizationType')"
                            >
                            </p-dropdown>
                            <div *ngIf="hasFieldError('organizationType')" class="error-message">
                                {{ getFieldError('organizationType') }}
                            </div>
                        </div>

                        <div class="md:col-span-2">
                            <label class="block font-medium text-gray-700 mb-2">Address</label>
                            <textarea
                                pTextarea
                                formControlName="address"
                                placeholder="Complete address"
                                rows="2"
                                class="w-full"
                            >
                            </textarea>
                        </div>

                        <div class="md:col-span-2">
                            <label class="block font-medium text-gray-700 mb-2">Facility Licence</label>

                            <!-- Licence Type Selection Table -->
                            <div class="border border-gray-300 rounded-lg overflow-hidden mb-4">
                                <table class="w-full">
                                    <thead class="bg-gray-50">
                                        <tr>
                                            <th class="px-4 py-3 text-left font-medium text-gray-700">Licence Type</th>
                                            <th class="px-4 py-3 text-center font-medium text-gray-700">DEL</th>
                                            <th class="px-4 py-3 text-center font-medium text-gray-700">
                                                NHP Site Licence
                                            </th>
                                            <th class="px-4 py-3 text-center font-medium text-gray-700">MDEL</th>
                                            <th class="px-4 py-3 text-center font-medium text-gray-700">
                                                Dealer's Licence
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr class="border-t border-gray-200">
                                            <td class="px-4 py-3 font-medium text-gray-700">
                                                Select applicable licences
                                            </td>
                                            <td class="px-4 py-3 text-center">
                                                <p-checkbox formControlName="hasDel" [binary]="true"></p-checkbox>
                                            </td>
                                            <td class="px-4 py-3 text-center">
                                                <p-checkbox
                                                    formControlName="hasNhpSiteLicence"
                                                    [binary]="true"
                                                ></p-checkbox>
                                            </td>
                                            <td class="px-4 py-3 text-center">
                                                <p-checkbox formControlName="hasMdel" [binary]="true"></p-checkbox>
                                            </td>
                                            <td class="px-4 py-3 text-center">
                                                <p-checkbox
                                                    formControlName="hasDealersLicence"
                                                    [binary]="true"
                                                ></p-checkbox>
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            <!-- Licence Number Fields -->
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div *ngIf="form.get('hasDel')?.value">
                                    <label class="block font-medium text-gray-700 mb-2">DEL Number</label>
                                    <input
                                        pInputText
                                        formControlName="delNumber"
                                        placeholder="Drug Establishment Licence Number"
                                        class="w-full"
                                    />
                                </div>

                                <div *ngIf="form.get('hasNhpSiteLicence')?.value">
                                    <label class="block font-medium text-gray-700 mb-2">NHP Site Licence</label>
                                    <input
                                        pInputText
                                        formControlName="nhpSiteLicence"
                                        placeholder="Natural Health Product Site Licence"
                                        class="w-full"
                                    />
                                </div>

                                <div *ngIf="form.get('hasMdel')?.value">
                                    <label class="block font-medium text-gray-700 mb-2">MDEL Number</label>
                                    <input
                                        pInputText
                                        formControlName="mdelNumber"
                                        placeholder="Medical Device Establishment Licence"
                                        class="w-full"
                                    />
                                </div>

                                <div *ngIf="form.get('hasDealersLicence')?.value">
                                    <label class="block font-medium text-gray-700 mb-2">Dealer's Licence</label>
                                    <input
                                        pInputText
                                        formControlName="dealersLicence"
                                        placeholder="Dealer's licence number"
                                        class="w-full"
                                    />
                                </div>
                            </div>
                        </div>

                        <div class="md:col-span-2">
                            <label class="block font-medium text-gray-700 mb-2">Notes</label>
                            <textarea
                                pTextarea
                                formControlName="notes"
                                placeholder="Additional notes"
                                rows="2"
                                class="w-full"
                            >
                            </textarea>
                        </div>

                        <!-- Contacts Section for Create Mode -->
                        <div class="md:col-span-2">
                            <div class="flex justify-between items-center mb-3">
                                <label class="block font-medium text-gray-700">Contacts</label>
                                <p-button
                                    severity="secondary"
                                    variant="outlined"
                                    size="small"
                                    icon="pi pi-plus"
                                    label="Add Contact"
                                    (click)="showAddContactDialog()"
                                />
                            </div>

                            <div *ngIf="organizationContacts().length > 0" class="space-y-2">
                                <div
                                    *ngFor="let contact of organizationContacts()"
                                    class="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                                >
                                    <div class="flex-1">
                                        <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                                        <div class="text-sm text-gray-500">{{ contact.email }}</div>
                                        <div *ngIf="contact.roleDescription" class="text-sm text-blue-600">
                                            {{ contact.roleDescription }}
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
                                            (click)="removeContactFromList(contact.id)"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div
                                *ngIf="organizationContacts().length === 0"
                                class="text-gray-500 text-center py-4 border-2 border-dashed border-gray-300 rounded-lg"
                            >
                                No contacts assigned to this organization
                            </div>
                        </div>

                        <!-- Save Organization Button -->
                        <div class="md:col-span-2 flex justify-end space-x-3 pt-4 border-t">
                            <p-button
                                severity="secondary"
                                variant="outlined"
                                (click)="switchToSearchMode()"
                                label="Cancel"
                                size="small"
                            />
                            <p-button
                                severity="primary"
                                (click)="saveOrganizationWithContacts()"
                                label="Save Organization"
                                size="small"
                                [disabled]="!form.valid"
                            />
                        </div>
                    </div>
                </form>
            </div>
        </div>

        <!-- Add Contact Dialog -->
        <p-dialog
            [(visible)]="showContactDialog"
            [header]="contactDialogMode === 'search' ? 'Add Contact' : 'Create New Contact'"
            [modal]="true"
            [closable]="true"
            styleClass="w-full max-w-md"
        >
            <div class="space-y-4">
                <div *ngIf="contactDialogMode === 'search'">
                    <label class="block font-medium text-gray-700 mb-2">Search for existing contact</label>
                    <qc-contact-selector (contactSelected)="onContactSelectedFromSelector($event)" />

                    <div class="text-center mt-4">
                        <p-button
                            severity="secondary"
                            variant="outlined"
                            (click)="switchToCreateContact()"
                            icon="pi pi-plus"
                            label="Create New Contact Instead"
                            size="small"
                        />
                    </div>
                </div>

                <div *ngIf="contactDialogMode === 'create'">
                    <form [formGroup]="contactForm" class="space-y-4">
                        <div>
                            <label class="block font-medium text-gray-700 mb-2">Full Name *</label>
                            <input
                                pInputText
                                formControlName="fullName"
                                placeholder="Enter full name"
                                class="w-full"
                                [class.ng-invalid]="
                                    contactForm.get('fullName')?.invalid && contactForm.get('fullName')?.touched
                                "
                            />
                        </div>

                        <div>
                            <label class="block font-medium text-gray-700 mb-2">Email</label>
                            <input
                                pInputText
                                formControlName="email"
                                type="email"
                                placeholder="Enter email"
                                class="w-full"
                                [class.ng-invalid]="
                                    contactForm.get('email')?.invalid && contactForm.get('email')?.touched
                                "
                            />
                        </div>

                        <div>
                            <label class="block font-medium text-gray-700 mb-2">Position Title</label>
                            <input
                                pInputText
                                formControlName="positionTitle"
                                placeholder="Enter position title"
                                class="w-full"
                            />
                        </div>

                        <div>
                            <label class="block font-medium text-gray-700 mb-2">Phone</label>
                            <input pInputText formControlName="phone" placeholder="Enter phone number" class="w-full" />
                        </div>
                    </form>

                    <div class="text-center mt-4">
                        <p-button
                            severity="secondary"
                            variant="outlined"
                            (click)="switchToSearchContact()"
                            icon="pi pi-arrow-left"
                            label="Back to Search"
                            size="small"
                        />
                    </div>
                </div>

                <div class="space-y-4">
                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Role Description</label>
                        <input
                            pInputText
                            [(ngModel)]="newContactRole"
                            placeholder="Enter role description"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Context</label>
                        <input pInputText [(ngModel)]="newContactContext" placeholder="Enter context" class="w-full" />
                    </div>
                </div>
            </div>

            <div class="flex justify-end space-x-2 mt-6">
                <p-button
                    severity="secondary"
                    variant="outlined"
                    (click)="closeContactDialog()"
                    label="Cancel"
                    size="small"
                />
                <p-button
                    severity="primary"
                    (click)="saveContact()"
                    label="Add Contact"
                    size="small"
                    [disabled]="!canSaveContact()"
                />
            </div>
        </p-dialog>

        <!-- Edit Contact Role Dialog -->
        <p-dialog
            [(visible)]="showEditRoleDialog"
            header="Edit Contact Role"
            [modal]="true"
            [closable]="true"
            styleClass="w-full max-w-md"
        >
            <div class="space-y-4">
                <div *ngIf="editingContact">
                    <div class="mb-4">
                        <div class="font-medium text-gray-900">{{ editingContact.fullName }}</div>
                        <div class="text-sm text-gray-500">{{ editingContact.email }}</div>
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Role Description</label>
                        <input
                            pInputText
                            [(ngModel)]="editContactRoleValue"
                            placeholder="Enter role description"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Context</label>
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

        <!-- Edit Organization Modal -->
        <p-dialog
            [(visible)]="showEditModal"
            [modal]="true"
            [style]="{ width: '60vw' }"
            [draggable]="false"
            [resizable]="false"
            header="Edit Organization"
            styleClass="p-dialog-header-minimize"
        >
            <div class="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div class="flex items-start">
                    <svg class="w-5 h-5 text-yellow-600 mt-0.5 mr-3" fill="currentColor" viewBox="0 0 20 20">
                        <path
                            fill-rule="evenodd"
                            d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                            clip-rule="evenodd"
                        />
                    </svg>
                    <div>
                        <h4 class="text-sm font-medium text-yellow-800">Global Resource Update</h4>
                        <p class="text-sm text-yellow-700 mt-1">
                            Changes to this organization will be visible in all Client Information Records where this
                            organization is assigned.
                        </p>
                    </div>
                </div>
            </div>

            <form [formGroup]="editForm" class="space-y-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="block font-medium text-gray-700 mb-2"> Organization Name * </label>
                        <input
                            pInputText
                            formControlName="organizationName"
                            placeholder="Enter organization name"
                            class="w-full"
                            [class.ng-invalid]="hasEditFieldError('organizationName')"
                        />
                        <div *ngIf="getEditFieldError('organizationName')" class="error-message">
                            {{ getEditFieldError('organizationName') }}
                        </div>
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2"> Organization Type * </label>
                        <p-dropdown
                            formControlName="organizationType"
                            [options]="organizationTypes"
                            placeholder="Select type"
                            optionLabel="label"
                            optionValue="value"
                            styleClass="w-full"
                            [class.ng-invalid]="hasEditFieldError('organizationType')"
                        >
                        </p-dropdown>
                        <div *ngIf="getEditFieldError('organizationType')" class="error-message">
                            {{ getEditFieldError('organizationType') }}
                        </div>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2">Address</label>
                        <textarea
                            pTextarea
                            formControlName="address"
                            placeholder="Complete address"
                            rows="2"
                            class="w-full"
                        >
                        </textarea>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2">Facility Licence</label>

                        <!-- Licence Type Selection Table -->
                        <div class="border border-gray-300 rounded-lg overflow-hidden mb-4">
                            <table class="w-full">
                                <thead class="bg-gray-50">
                                    <tr>
                                        <th class="px-4 py-3 text-left font-medium text-gray-700">Licence Type</th>
                                        <th class="px-4 py-3 text-center font-medium text-gray-700">DEL</th>
                                        <th class="px-4 py-3 text-center font-medium text-gray-700">
                                            NHP Site Licence
                                        </th>
                                        <th class="px-4 py-3 text-center font-medium text-gray-700">MDEL</th>
                                        <th class="px-4 py-3 text-center font-medium text-gray-700">
                                            Dealer's Licence
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr class="border-t border-gray-200">
                                        <td class="px-4 py-3 font-medium text-gray-700">Select applicable licences</td>
                                        <td class="px-4 py-3 text-center">
                                            <p-checkbox formControlName="hasDel" [binary]="true"></p-checkbox>
                                        </td>
                                        <td class="px-4 py-3 text-center">
                                            <p-checkbox
                                                formControlName="hasNhpSiteLicence"
                                                [binary]="true"
                                            ></p-checkbox>
                                        </td>
                                        <td class="px-4 py-3 text-center">
                                            <p-checkbox formControlName="hasMdel" [binary]="true"></p-checkbox>
                                        </td>
                                        <td class="px-4 py-3 text-center">
                                            <p-checkbox
                                                formControlName="hasDealersLicence"
                                                [binary]="true"
                                            ></p-checkbox>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <!-- Licence Number Fields -->
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div *ngIf="editForm.get('hasDel')?.value">
                                <label class="block font-medium text-gray-700 mb-2">DEL Number</label>
                                <input
                                    pInputText
                                    formControlName="delNumber"
                                    placeholder="Drug Establishment Licence Number"
                                    class="w-full"
                                />
                            </div>

                            <div *ngIf="editForm.get('hasNhpSiteLicence')?.value">
                                <label class="block font-medium text-gray-700 mb-2">NHP Site Licence</label>
                                <input
                                    pInputText
                                    formControlName="nhpSiteLicence"
                                    placeholder="Natural Health Product Site Licence"
                                    class="w-full"
                                />
                            </div>

                            <div *ngIf="editForm.get('hasMdel')?.value">
                                <label class="block font-medium text-gray-700 mb-2">MDEL Number</label>
                                <input
                                    pInputText
                                    formControlName="mdelNumber"
                                    placeholder="Medical Device Establishment Licence"
                                    class="w-full"
                                />
                            </div>

                            <div *ngIf="editForm.get('hasDealersLicence')?.value">
                                <label class="block font-medium text-gray-700 mb-2">Dealer's Licence</label>
                                <input
                                    pInputText
                                    formControlName="dealersLicence"
                                    placeholder="Dealer's licence number"
                                    class="w-full"
                                />
                            </div>
                        </div>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2">Notes</label>
                        <textarea
                            pTextarea
                            formControlName="notes"
                            placeholder="Additional notes"
                            rows="2"
                            class="w-full"
                        >
                        </textarea>
                    </div>

                    <!-- Contacts Management Section in Edit Modal -->
                    <div class="md:col-span-2">
                        <div class="flex justify-between items-center mb-3">
                            <label class="block font-medium text-gray-700">Contacts</label>
                            <p-button
                                severity="secondary"
                                variant="outlined"
                                size="small"
                                icon="pi pi-plus"
                                label="Add Contact"
                                (click)="showAddContactDialog()"
                            />
                        </div>

                        <div *ngIf="organizationContacts().length > 0" class="space-y-2 max-h-40 overflow-y-auto">
                            <div
                                *ngFor="let contact of organizationContacts()"
                                class="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                            >
                                <div class="flex-1">
                                    <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                                    <div class="text-sm text-gray-500">{{ contact.email }}</div>
                                    <div *ngIf="contact.roleDescription" class="text-sm text-blue-600">
                                        {{ contact.roleDescription }}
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
                                        (click)="removeContactFromOrganization(contact.id)"
                                    />
                                </div>
                            </div>
                        </div>

                        <div
                            *ngIf="organizationContacts().length === 0"
                            class="text-gray-500 text-center py-4 border border-dashed border-gray-300 rounded-lg"
                        >
                            No contacts assigned to this organization
                        </div>
                    </div>
                </div>
            </form>

            <div class="flex justify-end gap-2 mt-6">
                <p-button
                    severity="secondary"
                    variant="outlined"
                    (click)="closeEditModal()"
                    label="Cancel"
                    size="small"
                />
                <p-button
                    severity="primary"
                    (click)="saveOrganizationEdit()"
                    label="Save Changes"
                    size="small"
                    [disabled]="!editForm.valid"
                />
            </div>
        </p-dialog>
    `,
    styles: [
        `
            .error-message {
                color: #ef4444;
                font-size: 0.875rem;
                margin-top: 0.25rem;
            }

            .border-red-500 {
                border-color: #ef4444 !important;
            }

            .ng-invalid.ng-touched {
                border-color: #ef4444 !important;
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
export class OrganizationsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.ORGANIZATIONS;

    private clientRecordsService = inject(ClientRecordsService);

    mode = signal<OrganizationFormMode>(OrganizationFormMode.SEARCH);
    selectedOrganization = signal<OrganizationOption | null>(null);
    allOrganizations = signal<OrganizationOption[]>([]);
    filteredOrganizations = signal<OrganizationOption[]>([]);
    organizationContacts = signal<ContactWithRole[]>([]);

    searchControl = new FormControl('');

    showContactDialog = false;
    contactDialogMode: 'search' | 'create' = 'search';
    contactForm: FormGroup;
    newContactRole = '';
    newContactContext = '';
    selectedContactForAdd: ContactResponseDto | null = null;

    showEditRoleDialog = false;
    editingContact: ContactWithRole | null = null;
    editContactRoleValue = '';
    editContactContextValue = '';

    showEditModal = signal<boolean>(false);
    editForm!: FormGroup;

    organizationTypes = [
        { label: 'Client', value: OrganizationType.CLIENT },
        { label: 'Importer', value: OrganizationType.IMPORTER },
        { label: 'Distributor', value: OrganizationType.DISTRIBUTOR },
        { label: 'Wholesaler', value: OrganizationType.WHOLESALER },
        { label: 'MAH', value: OrganizationType.MAH },
        { label: 'Third Party Logistics', value: OrganizationType.THIRD_PARTY_LOGISTICS },
        { label: 'Fabricator', value: OrganizationType.FABRICATOR },
        { label: 'Primary Packager', value: OrganizationType.PRIMARY_PACKAGER },
        { label: 'Secondary Packager', value: OrganizationType.SECONDARY_PACKAGER },
        { label: 'Packager/Labeler', value: OrganizationType.PACKAGER_LABELER },
        { label: 'Tester', value: OrganizationType.TESTER },
        { label: 'Manufacturer', value: OrganizationType.MANUFACTURER },
        { label: 'Supplier', value: OrganizationType.SUPPLIER },
        { label: 'Labeller', value: OrganizationType.LABELLER },
    ];

    isFormValid = computed(() => {
        if (!this.form) return false;

        if (this.mode() === OrganizationFormMode.SEARCH) {
            return true;
        }

        if (this.mode() === OrganizationFormMode.CREATE) {
            return this.form.valid;
        }

        return this.form.valid;
    });

    override hasFieldError(fieldName: string): boolean {
        const field = this.form.get(fieldName);
        return !!(field && field.invalid && (field.dirty || field.touched));
    }

    override getFieldError(fieldName: string): string | null {
        const field = this.form.get(fieldName);
        if (!field || !field.errors || !field.touched) {
            return null;
        }

        if (field.errors['required']) {
            return `${fieldName} is required`;
        }
        if (field.errors['maxlength']) {
            return `${fieldName} is too long`;
        }
        if (field.errors['email']) {
            return `Invalid email format`;
        }

        return 'Invalid field';
    }

    createForm(): FormGroup {
        return this.fb.group({
            id: [''],
            organizationName: ['', [Validators.required, Validators.maxLength(255)]],
            organizationType: ['', [Validators.required]],
            address: ['', [Validators.maxLength(500)]],
            hasDel: [false],
            delNumber: ['', [Validators.maxLength(100)]],
            hasNhpSiteLicence: [false],
            nhpSiteLicence: ['', [Validators.maxLength(100)]],
            hasMdel: [false],
            mdelNumber: ['', [Validators.maxLength(100)]],
            hasDealersLicence: [false],
            dealersLicence: ['', [Validators.maxLength(100)]],
            notes: ['', [Validators.maxLength(1000)]],
        });
    }

    createEditForm(): FormGroup {
        return this.fb.group({
            id: [''],
            organizationName: ['', [Validators.required, Validators.maxLength(255)]],
            organizationType: ['', [Validators.required]],
            address: ['', [Validators.maxLength(500)]],
            hasDel: [false],
            delNumber: ['', [Validators.maxLength(100)]],
            hasNhpSiteLicence: [false],
            nhpSiteLicence: ['', [Validators.maxLength(100)]],
            hasMdel: [false],
            mdelNumber: ['', [Validators.maxLength(100)]],
            hasDealersLicence: [false],
            dealersLicence: ['', [Validators.maxLength(100)]],
            notes: ['', [Validators.maxLength(1000)]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
        this.setupContactForm();
        this.editForm = this.createEditForm();
        this.loadAllOrganizations();
        this.setupValidationWatcher();

        if (this.initialData && this.initialData.id) {
            this.selectedOrganization.set(this.initialData);
            this.mode.set(OrganizationFormMode.DISPLAY);
            this.loadOrganizationContacts(this.initialData.id);
        }
    }

    private setupContactForm(): void {
        this.contactForm = this.fb.group({
            fullName: ['', [Validators.required, Validators.maxLength(255)]],
            email: ['', [Validators.email, Validators.maxLength(255)]],
            positionTitle: ['', [Validators.maxLength(255)]],
            phone: ['', [Validators.maxLength(50)]],
        });
    }

    private loadAllOrganizations(): void {
        this.clientRecordsService
            .getAllOrganizations()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (organizations) => {
                    this.allOrganizations.set(organizations);
                },
                error: (error) => {
                    console.error('Error loading organizations:', error);
                },
            });
    }

    private loadOrganizationContacts(organizationId: string): void {
        console.log('loadOrganizationContacts called for organization ID:', organizationId);
        this.clientRecordsService
            .getContactsForOrganization(organizationId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (contacts) => {
                    console.log('Loaded contacts for organization:', contacts);
                    this.organizationContacts.set(contacts);
                },
                error: (error) => {
                    console.error('Error loading organization contacts:', error);
                    this.organizationContacts.set([]);
                },
            });
    }

    private setupValidationWatcher(): void {
        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.validationChange.emit(this.isFormValid());
        });
    }

    searchOrganizations(event: any): void {
        const query = event.query?.toLowerCase() || '';
        const filtered = this.allOrganizations().filter(
            (organization) =>
                organization.organizationName.toLowerCase().includes(query) ||
                organization.organizationType.toLowerCase().includes(query),
        );
        this.filteredOrganizations.set(filtered);
    }

    onContactSelectedFromSelector(contact: ContactResponseDto): void {
        this.selectedContactForAdd = contact;
    }

    onOrganizationSelected(event: any): void {
        const organization: OrganizationOption = event.value || event;
        this.selectedOrganization.set(organization);
        this.mode.set(OrganizationFormMode.DISPLAY);
        this.form.patchValue({
            id: organization.id,
            organizationName: organization.organizationName,
            organizationType: organization.organizationType,
            address: organization.address,
            hasDel: organization.hasDel ?? !!organization.delNumber,
            delNumber: organization.delNumber,
            hasNhpSiteLicence: organization.hasNhpSiteLicence ?? !!organization.nhpSiteLicence,
            nhpSiteLicence: organization.nhpSiteLicence,
            hasMdel: organization.hasMdel ?? !!organization.mdelNumber,
            mdelNumber: organization.mdelNumber,
            hasDealersLicence: organization.hasDealersLicence ?? !!organization.dealersLicence,
            dealersLicence: organization.dealersLicence,
            notes: organization.notes,
        });
        this.loadOrganizationContacts(organization.id);
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isFormValid());
    }

    switchToCreateMode(): void {
        this.mode.set(OrganizationFormMode.CREATE);
        this.form.reset({
            organizationName: '',
            organizationType: '',
            address: '',
            hasDel: false,
            delNumber: '',
            hasNhpSiteLicence: false,
            nhpSiteLicence: '',
            hasMdel: false,
            mdelNumber: '',
            hasDealersLicence: false,
            dealersLicence: '',
            notes: '',
        });
        this.selectedOrganization.set(null);
        this.organizationContacts.set([]);
        this.validationChange.emit(this.isFormValid());
    }

    switchToSearchMode(): void {
        this.mode.set(OrganizationFormMode.SEARCH);
        this.form.reset({
            organizationName: '',
            organizationType: '',
            address: '',
            hasDel: false,
            delNumber: '',
            hasNhpSiteLicence: false,
            nhpSiteLicence: '',
            hasMdel: false,
            mdelNumber: '',
            hasDealersLicence: false,
            dealersLicence: '',
            notes: '',
        });
        this.selectedOrganization.set(null);
        this.organizationContacts.set([]);
        this.searchControl.setValue('');
        this.validationChange.emit(this.isFormValid());
    }

    showAddContactDialog(): void {
        this.showContactDialog = true;
        this.contactDialogMode = 'search';
        this.resetContactDialog();
    }

    closeContactDialog(): void {
        this.showContactDialog = false;
        this.resetContactDialog();
    }

    switchToCreateContact(): void {
        this.contactDialogMode = 'create';
        this.contactForm.reset();
    }

    switchToSearchContact(): void {
        this.contactDialogMode = 'search';
        this.contactForm.reset();
        this.selectedContactForAdd = null;
    }

    canSaveContact(): boolean {
        if (this.contactDialogMode === 'search') {
            return !!this.selectedContactForAdd;
        } else {
            return this.contactForm.valid;
        }
    }

    saveContact(): void {
        if (!this.canSaveContact()) {
            return;
        }

        if (this.contactDialogMode === 'create') {
            this.clientRecordsService
                .createContact(this.contactForm.value)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (contact) => {
                        this.addContactToOrganization(contact.id);
                    },
                    error: (error) => {
                        console.error('Error creating contact:', error);
                    },
                });
        } else if (this.selectedContactForAdd) {
            this.addContactToOrganization(this.selectedContactForAdd.id);
        }
    }

    private addContactToOrganization(contactId: string): void {
        const organizationId = this.selectedOrganization()?.id;
        if (organizationId) {
            this.clientRecordsService
                .addContactToOrganization(organizationId, contactId, this.newContactRole, this.newContactContext)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.loadOrganizationContacts(organizationId);
                        this.closeContactDialog();
                    },
                    error: (error) => {
                        console.error('Error adding contact to organization:', error);
                    },
                });
        } else {
            this.addContactToLocalList(contactId);
        }
    }

    private addContactToLocalList(contactId: string): void {
        const contact = this.selectedContactForAdd;
        if (contact) {
            const contactWithRole: ContactWithRole = {
                ...contact,
                roleDescription: this.newContactRole,
                context: this.newContactContext,
            };

            const currentContacts = this.organizationContacts();
            if (!currentContacts.find((c) => c.id === contactId)) {
                this.organizationContacts.set([...currentContacts, contactWithRole]);
            }
            this.closeContactDialog();
        }
    }

    removeContactFromOrganization(contactId: string): void {
        const organizationId = this.selectedOrganization()?.id;
        if (!organizationId) {
            return;
        }

        this.clientRecordsService
            .removeContactFromOrganization(organizationId, contactId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.loadOrganizationContacts(organizationId);
                },
                error: (error) => {
                    console.error('Error removing contact from organization:', error);
                },
            });
    }

    removeContactFromList(contactId: string): void {
        if (this.mode() === 'display') {
            this.removeContactFromOrganization(contactId);
        } else {
            const currentContacts = this.organizationContacts();
            const filteredContacts = currentContacts.filter((contact) => contact.id !== contactId);
            this.organizationContacts.set(filteredContacts);
        }
    }

    editContactRole(contact: ContactWithRole): void {
        this.editingContact = contact;
        this.editContactRoleValue = contact.roleDescription || '';
        this.editContactContextValue = contact.context || '';
        this.showEditRoleDialog = true;
    }

    closeEditRoleDialog(): void {
        this.showEditRoleDialog = false;
        this.editingContact = null;
        this.editContactRoleValue = '';
        this.editContactContextValue = '';
    }

    updateContactRole(): void {
        if (!this.editingContact) {
            return;
        }

        if (this.mode() === 'display' && this.selectedOrganization()) {
            const organizationId = this.selectedOrganization()!.id;
            const contactId = this.editingContact.id;

            this.clientRecordsService
                .updateOrganizationContactRole(
                    organizationId,
                    contactId,
                    this.editContactRoleValue,
                    this.editContactContextValue,
                )
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.loadOrganizationContacts(organizationId);
                        this.closeEditRoleDialog();
                    },
                    error: (error) => {
                        console.error('Error updating contact role:', error);
                    },
                });
        } else {
            const currentContacts = this.organizationContacts();
            const updatedContacts = currentContacts.map((contact) =>
                contact.id === this.editingContact!.id
                    ? { ...contact, roleDescription: this.editContactRoleValue, context: this.editContactContextValue }
                    : contact,
            );
            this.organizationContacts.set(updatedContacts);
            this.closeEditRoleDialog();
        }
    }

    private resetContactDialog(): void {
        this.selectedContactForAdd = null;
        this.contactForm.reset();
        this.newContactRole = '';
        this.newContactContext = '';
    }

    saveOrganizationWithContacts(): void {
        if (!this.form.valid) {
            // Mark all fields as touched to show validation errors
            Object.keys(this.form.controls).forEach((key) => {
                const control = this.form.get(key);
                if (control) {
                    control.markAsTouched();
                }
            });

            console.error('Form is invalid:', this.form.errors);
            Object.keys(this.form.controls).forEach((key) => {
                const control = this.form.get(key);
                if (control && control.invalid) {
                    console.error(`Field ${key} is invalid:`, control.errors);
                }
            });
            return;
        }

        const formValue = this.form.value;
        const { id, ...organizationData } = formValue;

        // Clean up the data - only remove null/undefined values, keep empty strings for validation
        const cleanedData = Object.entries(organizationData).reduce((acc, [key, value]) => {
            if (value === null || value === undefined) {
                return acc;
            }
            // Keep empty strings for required fields so backend can validate them
            acc[key] = value;
            return acc;
        }, {} as any);

        console.log('Sending organization data:', cleanedData);
        console.log('Form valid:', this.form.valid);
        console.log('Form errors:', this.form.errors);

        const contactsToAdd = this.organizationContacts();

        this.clientRecordsService
            .createOrganization(cleanedData)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (createdOrganization: any) => {
                    console.log('Organization created successfully:', createdOrganization);
                    if (contactsToAdd.length > 0) {
                        this.saveContactsForOrganization(createdOrganization.id, contactsToAdd, createdOrganization);
                    } else {
                        this.finishOrganizationSave(createdOrganization);
                    }
                },
                error: (error: any) => {
                    console.error('Error creating organization:', error);
                },
            });
    }

    private saveContactsForOrganization(organizationId: string, contacts: ContactWithRole[], organization: any): void {
        console.log('saveContactsForOrganization called with:', { organizationId, contacts, organization });

        const saveContactObservables = contacts.map((contact) => {
            console.log('Creating observable for contact:', contact);
            return this.clientRecordsService.addContactToOrganization(
                organizationId,
                contact.id,
                contact.roleDescription,
                contact.context,
            );
        });

        console.log('Save contact observables count:', saveContactObservables.length);

        if (saveContactObservables.length > 0) {
            forkJoin(saveContactObservables)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (results) => {
                        console.log('All contacts saved successfully:', results);
                        this.finishOrganizationSave(organization);
                    },
                    error: (error: any) => {
                        console.error('Error saving organization contacts:', error);
                        this.finishOrganizationSave(organization);
                    },
                });
        } else {
            console.log('No contacts to save, finishing organization save');
            this.finishOrganizationSave(organization);
        }
    }

    private finishOrganizationSave(organization: any): void {
        console.log('finishOrganizationSave called with organization:', organization);
        this.selectedOrganization.set(organization);
        this.mode.set(OrganizationFormMode.DISPLAY);
        this.form.patchValue(organization);
        console.log('Loading organization contacts for ID:', organization.id);
        this.loadOrganizationContacts(organization.id);
        this.formChange.emit(organization);
    }

    openEditModal(): void {
        const organization = this.selectedOrganization();
        if (organization) {
            this.editForm.patchValue({
                id: organization.id,
                organizationName: organization.organizationName,
                organizationType: organization.organizationType,
                address: organization.address,
                hasDel: organization.hasDel,
                delNumber: organization.delNumber,
                hasNhpSiteLicence: organization.hasNhpSiteLicence,
                nhpSiteLicence: organization.nhpSiteLicence,
                hasMdel: organization.hasMdel,
                mdelNumber: organization.mdelNumber,
                hasDealersLicence: organization.hasDealersLicence,
                dealersLicence: organization.dealersLicence,
                notes: organization.notes,
            });

            // Load organization contacts for editing
            this.loadOrganizationContacts(organization.id);
            this.showEditModal.set(true);
        }
    }

    closeEditModal(): void {
        this.showEditModal.set(false);
        this.editForm.reset();

        // Reload organization contacts to reflect any changes in the main view
        const organization = this.selectedOrganization();
        if (organization) {
            this.loadOrganizationContacts(organization.id);
        }
    }

    saveOrganizationEdit(): void {
        if (this.editForm.valid) {
            const editedOrganization = this.editForm.value;

            this.clientRecordsService
                .updateOrganization(editedOrganization.id, editedOrganization)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (updatedOrganization) => {
                        this.selectedOrganization.set(updatedOrganization);
                        this.form.patchValue(updatedOrganization);
                        this.formChange.emit(this.form.value);
                        this.closeEditModal();
                        console.log('Organization updated successfully');
                    },
                    error: (error) => {
                        console.error('Error updating organization:', error);
                    },
                });
        }
    }

    hasEditFieldError(fieldName: string): boolean {
        const field = this.editForm.get(fieldName);
        return !!(field && field.invalid && (field.dirty || field.touched));
    }

    getEditFieldError(fieldName: string): string | null {
        const field = this.editForm.get(fieldName);
        if (field && field.errors && (field.dirty || field.touched)) {
            if (field.errors['required']) {
                return `${fieldName} is required`;
            }
            if (field.errors['maxlength']) {
                return `${fieldName} is too long`;
            }
            if (field.errors['email']) {
                return `Please enter a valid email address`;
            }
        }
        return null;
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
    }
}

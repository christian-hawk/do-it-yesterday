import { Component, OnInit, inject, signal, input, output, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { Button } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ClientRecordsService } from '../../../../../../core/services/client-records.service';
import { OrganizationContactsManagerComponent } from './organization-contacts-manager.component';
import { OrganizationType } from '@qc/shared/enums';
import { ContactResponseDto } from '@qc/shared';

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
}

interface ContactWithRole extends ContactResponseDto {
    roleDescription?: string;
    context?: string;
}

@Component({
    selector: 'qc-organization-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule,
        Button,
        DropdownModule,
        CheckboxModule,
        OrganizationContactsManagerComponent,
    ],
    template: `
        <div class="space-y-4">
            <div *ngIf="mode() === 'edit'" class="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div class="flex items-start">
                    <span class="material-symbols-outlined w-5 h-5 text-yellow-600 mt-0.5 mr-3"> warning </span>
                    <div>
                        <h4 class="text-sm font-medium text-yellow-800">Global Resource Update</h4>
                        <p class="text-sm text-yellow-700 mt-1">
                            Changes to this organization will be visible in all Client Information Records where this
                            organization is assigned.
                        </p>
                    </div>
                </div>
            </div>

            <form [formGroup]="form" class="space-y-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="block text-sm mb-1">Organization Name *</label>
                        <input
                            pInputText
                            formControlName="organizationName"
                            placeholder="Enter organization name"
                            class="w-full"
                            [class.border-red-500]="hasFieldError('organizationName')"
                        />
                        <div *ngIf="hasFieldError('organizationName')" class="text-rose-500 text-sm mt-1">
                            {{ getFieldError('organizationName') }}
                        </div>
                    </div>

                    <div>
                        <label class="block text-sm mb-1">Organization Type *</label>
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
                        <div *ngIf="hasFieldError('organizationType')" class="text-rose-500 text-sm mt-1">
                            {{ getFieldError('organizationType') }}
                        </div>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block text-sm mb-1">Address</label>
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
                        <label class="block text-sm mb-1">Facility Licence</label>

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

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div *ngIf="form.get('hasDel')?.value">
                                <label class="block text-sm mb-1">DEL Number</label>
                                <input
                                    pInputText
                                    formControlName="delNumber"
                                    placeholder="Drug Establishment Licence Number"
                                    class="w-full"
                                />
                            </div>

                            <div *ngIf="form.get('hasNhpSiteLicence')?.value">
                                <label class="block text-sm mb-1">NHP Site Licence</label>
                                <input
                                    pInputText
                                    formControlName="nhpSiteLicence"
                                    placeholder="Natural Health Product Site Licence"
                                    class="w-full"
                                />
                            </div>

                            <div *ngIf="form.get('hasMdel')?.value">
                                <label class="block text-sm mb-1">MDEL Number</label>
                                <input
                                    pInputText
                                    formControlName="mdelNumber"
                                    placeholder="Medical Device Establishment Licence"
                                    class="w-full"
                                />
                            </div>

                            <div *ngIf="form.get('hasDealersLicence')?.value">
                                <label class="block text-sm mb-1">Dealer's Licence</label>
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
                        <label class="block text-sm mb-1">Notes</label>
                        <textarea
                            pTextarea
                            formControlName="notes"
                            placeholder="Additional notes"
                            rows="2"
                            class="w-full"
                        >
                        </textarea>
                    </div>

                    <div class="md:col-span-2">
                        <qc-organization-contacts-manager
                            [organizationId]="organization()?.id"
                            [contacts]="organizationContacts()"
                            [isEditMode]="mode() === 'edit'"
                            (contactsUpdated)="onContactsUpdated()"
                            (contactAdded)="onContactAdded($event)"
                            (contactRemoved)="onContactRemoved($event)"
                            (contactRoleUpdated)="onContactRoleUpdated($event)"
                        />
                    </div>

                    <div class="md:col-span-2 flex justify-end space-x-3 pt-8 mt-5 border-t border-t-gray-200">
                        <p-button
                            severity="secondary"
                            variant="outlined"
                            (click)="handleCancel()"
                            label="Cancel"
                            size="small"
                        />
                        <p-button
                            severity="primary"
                            (click)="handleSave()"
                            [label]="mode() === 'edit' ? 'Save Changes' : 'Save Organization'"
                            size="small"
                            [disabled]="!form.valid"
                        />
                    </div>
                </div>
            </form>
        </div>
    `,

})
export class OrganizationFormComponent implements OnInit {
    private clientRecordsService = inject(ClientRecordsService);
    private fb = inject(FormBuilder);
    private destroy$ = new Subject<void>();

    mode = input<'create' | 'edit'>('create');
    organization = input<OrganizationOption | null>(null);

    organizationContacts = signal<ContactWithRole[]>([]);

    save = output<OrganizationOption>();
    cancel = output<void>();

    form: FormGroup;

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

    ngOnInit(): void {
        this.createForm();
        this.setupGlobalValidationListener();
        this.loadFormData();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private setupGlobalValidationListener(): void {
        const validateAllHandler = (event: CustomEvent) => {
            console.log('Organization form received validateAllForms event:', event.detail);
            
            // Trigger validation like in handleSave()
            console.log('Triggering validation for organization form');
            if (!this.form.valid) {
                Object.keys(this.form.controls).forEach((key) => {
                    const control = this.form.get(key);
                    if (control) {
                        control.markAsTouched();
                    }
                });
            }
        };

        // Listen for global validation events
        document.addEventListener('validateAllForms', validateAllHandler as EventListener);
        
        // Clean up listener on destroy
        this.destroy$.subscribe(() => {
            document.removeEventListener('validateAllForms', validateAllHandler as EventListener);
        });
    }



    private createForm(): void {
        this.form = this.fb.group({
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

    private loadFormData(): void {
        const org = this.organization();
        if (org) {
            this.form.patchValue({
                id: org.id,
                organizationName: org.organizationName,
                organizationType: org.organizationType,
                address: org.address,
                hasDel: org.hasDel ?? !!org.delNumber,
                delNumber: org.delNumber,
                hasNhpSiteLicence: org.hasNhpSiteLicence ?? !!org.nhpSiteLicence,
                nhpSiteLicence: org.nhpSiteLicence,
                hasMdel: org.hasMdel ?? !!org.mdelNumber,
                mdelNumber: org.mdelNumber,
                hasDealersLicence: org.hasDealersLicence ?? !!org.dealersLicence,
                dealersLicence: org.dealersLicence,
                notes: org.notes,
            });

            if (org.id) {
                this.loadOrganizationContacts(org.id);
            }
        } else {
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
            this.organizationContacts.set([]);
        }
    }

    private loadOrganizationContacts(organizationId: string): void {
        this.clientRecordsService
            .getContactsForOrganization(organizationId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (contacts) => {
                    this.organizationContacts.set(contacts);
                },
                error: (error) => {
                    console.error('Error loading organization contacts:', error);
                    this.organizationContacts.set([]);
                },
            });
    }

    hasFieldError(fieldName: string): boolean {
        const field = this.form.get(fieldName);
        return !!(field && field.invalid && (field.dirty || field.touched));
    }

    getFieldError(fieldName: string): string | null {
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

    onContactsUpdated(): void {
        const orgId = this.organization()?.id;
        if (orgId) {
            this.loadOrganizationContacts(orgId);
        }
    }

    onContactAdded(contact: ContactWithRole): void {
        const currentContacts = this.organizationContacts();
        if (!currentContacts.find((c) => c.id === contact.id)) {
            this.organizationContacts.set([...currentContacts, contact]);
        }
    }

    onContactRemoved(contactId: string): void {
        const currentContacts = this.organizationContacts();
        const filteredContacts = currentContacts.filter((contact) => contact.id !== contactId);
        this.organizationContacts.set(filteredContacts);
    }

    onContactRoleUpdated(update: { contactId: string; role: string; context: string }): void {
        const currentContacts = this.organizationContacts();
        const updatedContacts = currentContacts.map((contact) =>
            contact.id === update.contactId
                ? { ...contact, roleDescription: update.role, context: update.context }
                : contact,
        );
        this.organizationContacts.set(updatedContacts);
    }

    handleCancel(): void {
        this.cancel.emit();
    }

    handleSave(): void {
        if (!this.form.valid) {
            Object.keys(this.form.controls).forEach((key) => {
                const control = this.form.get(key);
                if (control) {
                    control.markAsTouched();
                }
            });
            return;
        }

        const formValue = this.form.value;
        console.log('🔍 Form value before destructuring:', formValue);
        const { id, ...organizationData } = formValue;
        console.log('🔍 ID extracted:', id);
        console.log('🔍 Organization data after destructuring:', organizationData);

        const cleanedData = Object.entries(organizationData).reduce((acc, [key, value]) => {
            if (value === null || value === undefined) {
                return acc;
            }
            acc[key] = value;
            return acc;
        }, {} as any);
        
        console.log('🔍 Cleaned data to be sent:', cleanedData);
        console.log('🔍 Mode:', this.mode());

        if (this.mode() === 'edit' && id) {
            this.updateOrganization(id, cleanedData);
        } else {
            this.createOrganization(cleanedData);
        }
    }

    private updateOrganization(id: string, data: any): void {
        this.clientRecordsService
            .updateOrganization(id, data)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (updatedOrganization) => {
                    this.save.emit(updatedOrganization);
                },
                error: (error) => {
                    console.error('Error updating organization:', error);
                },
            });
    }

    private createOrganization(data: any): void {
        const contactsToAdd = this.organizationContacts();

        this.clientRecordsService
            .createOrganization(data)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (createdOrganization: any) => {
                    if (contactsToAdd.length > 0) {
                        this.saveContactsForOrganization(createdOrganization.id, contactsToAdd, createdOrganization);
                    } else {
                        this.save.emit(createdOrganization);
                    }
                },
                error: (error: any) => {
                    console.error('Error creating organization:', error);
                },
            });
    }

    private saveContactsForOrganization(organizationId: string, contacts: ContactWithRole[], organization: any): void {
        const saveContactObservables = contacts.map((contact) => {
            return this.clientRecordsService.addContactToOrganization(
                organizationId,
                contact.id,
                contact.roleDescription,
                contact.context,
            );
        });

        if (saveContactObservables.length > 0) {
            forkJoin(saveContactObservables)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.save.emit(organization);
                    },
                    error: (error: any) => {
                        console.error('Error saving organization contacts:', error);
                        this.save.emit(organization);
                    },
                });
        } else {
            this.save.emit(organization);
        }
    }
}

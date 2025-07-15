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
import { ClientRecordsService } from '../../../core/services/client-records.service';
import { OrganizationType } from '@qc/shared/enums';
import { CreateOrganizationRequestDto, OrganizationResponseDto } from '@qc/shared/dto';
import { OrganizationContactsManagerComponent } from './organization-contacts-manager.component';
import { ContactWithRole } from '../../interfaces/contact.interface';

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
                            <div>
                                <label class="block text-sm mb-1">DEL Number</label>
                                <input
                                    pInputText
                                    formControlName="delNumber"
                                    placeholder="Enter DEL number"
                                    class="w-full"
                                    [disabled]="!form.get('hasDel')?.value"
                                />
                            </div>
                            <div>
                                <label class="block text-sm mb-1">NHP Site Licence Number</label>
                                <input
                                    pInputText
                                    formControlName="nhpSiteLicence"
                                    placeholder="Enter NHP site licence number"
                                    class="w-full"
                                    [disabled]="!form.get('hasNhpSiteLicence')?.value"
                                />
                            </div>
                            <div>
                                <label class="block text-sm mb-1">MDEL Number</label>
                                <input
                                    pInputText
                                    formControlName="mdelNumber"
                                    placeholder="Enter MDEL number"
                                    class="w-full"
                                    [disabled]="!form.get('hasMdel')?.value"
                                />
                            </div>
                            <div>
                                <label class="block text-sm mb-1">Dealer's Licence Number</label>
                                <input
                                    pInputText
                                    formControlName="dealersLicence"
                                    placeholder="Enter dealer's licence number"
                                    class="w-full"
                                    [disabled]="!form.get('hasDealersLicence')?.value"
                                />
                            </div>
                        </div>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block text-sm mb-1">Notes</label>
                        <textarea
                            pTextarea
                            formControlName="notes"
                            placeholder="Notes about this organization"
                            rows="3"
                            class="w-full"
                        ></textarea>
                    </div>
                </div>
            </form>

            <div *ngIf="showContactsManager()" class="mt-6">
                <qc-organization-contacts-manager
                    [organizationId]="organizationId() || ''"
                    [contacts]="organizationContacts()"
                    [isEditMode]="mode() === 'edit'"
                    (contactsUpdated)="onContactsUpdated()"
                    (contactAdded)="onContactAdded($event)"
                    (contactRemoved)="onContactRemoved($event)"
                    (contactRoleUpdated)="onContactRoleUpdated($event)"
                />
            </div>

            <div class="flex justify-end gap-2 mt-6">
                <p-button
                    label="Cancel"
                    icon="pi pi-times"
                    severity="secondary"
                    [outlined]="true"
                    (click)="onCancel()"
                />
                <p-button
                    label="Save"
                    icon="pi pi-check"
                    [disabled]="!form.valid || isSubmitting()"
                    [loading]="isSubmitting()"
                    (click)="onSubmit()"
                />
            </div>
        </div>
    `,
})
export class OrganizationFormComponent implements OnInit {
    private fb = inject(FormBuilder);
    private clientRecordsService = inject(ClientRecordsService);
    private destroy$ = new Subject<void>();

    mode = input<'create' | 'edit'>('create');
    organization = input<OrganizationResponseDto | null>(null);
    organizationId = input<string | null>(null);
    showContactsManager = input<boolean>(true);
    
    save = output<CreateOrganizationRequestDto>();
    cancel = output<void>();

    form!: FormGroup;
    isSubmitting = signal(false);
    
    organizationContacts = signal<ContactWithRole[]>([]);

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
        { label: 'Packager Labeler', value: OrganizationType.PACKAGER_LABELER },
        { label: 'Tester', value: OrganizationType.TESTER },
        { label: 'Manufacturer', value: OrganizationType.MANUFACTURER },
        { label: 'Supplier', value: OrganizationType.SUPPLIER },
        { label: 'Labeller', value: OrganizationType.LABELLER },
    ];

    ngOnInit() {
        this.initializeForm();
        this.loadData();
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private initializeForm() {
        this.form = this.fb.group({
            organizationName: ['', [Validators.required]],
            organizationType: ['', [Validators.required]],
            address: [''],
            hasDel: [false],
            delNumber: [''],
            hasNhpSiteLicence: [false],
            nhpSiteLicence: [''],
            hasMdel: [false],
            mdelNumber: [''],
            hasDealersLicence: [false],
            dealersLicence: [''],
            notes: ['']
        });

        if (this.organization()) {
            this.form.patchValue(this.organization()!);
        }
    }

    private loadData() {
        if (this.mode() === 'edit' && this.organizationId()) {
            this.loadOrganizationContacts();
        }
    }

    private loadOrganizationContacts() {
        const organizationId = this.organizationId();
        if (!organizationId) return;

        // Load organization contacts if needed
        // For now, we'll start with empty array
        this.organizationContacts.set([]);
    }

    onContactsUpdated() {
        console.log('Contacts updated for organization');
    }

    onContactAdded(contact: ContactWithRole) {
        this.organizationContacts.update(contacts => [...contacts, contact]);
    }

    onContactRemoved(contactId: string) {
        this.organizationContacts.update(contacts => 
            contacts.filter(c => c.id !== contactId)
        );
    }

    onContactRoleUpdated(data: { contactId: string; role: string; context: string }) {
        this.organizationContacts.update(contacts => 
            contacts.map(c => 
                c.id === data.contactId 
                    ? { ...c, roleDescription: data.role, context: data.context }
                    : c
            )
        );
    }

    hasFieldError(fieldName: string): boolean {
        const field = this.form.get(fieldName);
        return !!(field && field.invalid && (field.dirty || field.touched));
    }

    getFieldError(fieldName: string): string | null {
        const field = this.form.get(fieldName);
        if (field && field.errors) {
            if (field.errors['required']) {
                return 'This field is required';
            }
            // Add more error types as needed
        }
        return null;
    }

    onSubmit() {
        if (this.form.valid) {
            this.isSubmitting.set(true);
            const formValue = this.form.value;
            
            const organizationData: CreateOrganizationRequestDto = {
                organizationName: formValue.organizationName,
                organizationType: formValue.organizationType,
                address: formValue.address,
                hasDel: formValue.hasDel,
                delNumber: formValue.delNumber,
                hasNhpSiteLicence: formValue.hasNhpSiteLicence,
                nhpSiteLicence: formValue.nhpSiteLicence,
                hasMdel: formValue.hasMdel,
                mdelNumber: formValue.mdelNumber,
                hasDealersLicence: formValue.hasDealersLicence,
                dealersLicence: formValue.dealersLicence,
                notes: formValue.notes
            };

            this.save.emit(organizationData);
            this.isSubmitting.set(false);
        }
    }

    onCancel() {
        this.cancel.emit();
    }
} 
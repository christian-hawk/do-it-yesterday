import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { DropdownModule } from 'primeng/dropdown';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { DialogModule } from 'primeng/dialog';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { OrganizationSelectorComponent } from '../../../../../shared/components/entity-selection/organization-selector.component';
import { WarehouseContactsManagerComponent } from '../../../../../shared/components/entity-selection/warehouse-contacts-manager.component';
import { ContactWithRole } from '../../../../../shared/interfaces/contact.interface';

@Component({
    selector: 'qc-warehouse-details-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule,
        CheckboxModule,
        DropdownModule,
        AutoCompleteModule,
        DialogModule,
        OrganizationSelectorComponent,
        WarehouseContactsManagerComponent,
    ],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Basic Information</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <qc-organization-selector
                            label="Organization"
                            [required]="true"
                            [disabled]="isReadOnly"
                            [useInlineForm]="true"
                            [useTaggedDisplay]="true"
                            [showCreateButton]="true"
                            [initialValue]="initialOrganization"
                            (organizationSelected)="onOrganizationSelected($event)"
                            (organizationCleared)="onOrganizationCleared()"
                            (organizationCreated)="onOrganizationSelected($event)"
                            (validationChange)="onOrganizationValidationChange($event)"
                            #organizationSelector
                        />

                        <div class="form-field">
                            <label class="block text-sm mb-1">
                                Storage Type
                                <span class="text-red-500">*</span>
                            </label>
                            <p-dropdown
                                formControlName="storageType"
                                [options]="storageTypeOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Select storage type"
                                class="w-full"
                                [class.border-red-500]="hasFieldError('storageType')"
                            >
                            </p-dropdown>
                            <div *ngIf="getFieldError('storageType')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('storageType') }}
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1">
                                Warehouse Name
                                <span class="text-red-500">*</span>
                            </label>
                            <input
                                pInputText
                                formControlName="warehouseName"
                                placeholder="Enter warehouse name"
                                class="w-full"
                                [class.border-red-500]="hasFieldError('warehouseName')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('warehouseName')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('warehouseName') }}
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1"> Warehouse Address </label>
                            <textarea
                                pTextarea
                                formControlName="warehouseAddress"
                                placeholder="123 Industrial Ave, Toronto, ON M1B 2C3"
                                rows="3"
                                class="w-full"
                                [readonly]="isReadOnly"
                            >
                            </textarea>
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1"> Warehouse Website </label>
                            <input
                                pInputText
                                formControlName="warehouseWebsite"
                                placeholder="www.warehouse-solutions.com"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="md:col-span-2">
                            <qc-warehouse-contacts-manager
                                [contacts]="warehouseContacts"
                                [disabled]="isReadOnly"
                                (contactAdded)="onWarehouseContactUpsert($event)"
                                (contactRemoved)="onWarehouseContactRemoved($event)"
                            />
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Quality Management</h4>

                    <div class="space-y-4">
                        <div class="flex items-start space-x-3">
                            <p-checkbox
                                formControlName="clientImporterDelAnnex"
                                [binary]="true"
                                inputId="clientImporterDelAnnex"
                            >
                            </p-checkbox>
                            <div class="flex-1">
                                <label for="clientImporterDelAnnex" class="block cursor-pointer">
                                    Warehouse on Client/Importer DEL Annex
                                </label>
                                <p class="text-xs text-gray-500 mt-1">
                                    Is this warehouse listed on the client's or importer's DEL annex?
                                </p>
                            </div>
                        </div>

                        <div class="flex items-start space-x-3">
                            <p-checkbox formControlName="hasOwnQms" [binary]="true" inputId="hasOwnQms"> </p-checkbox>
                            <div class="flex-1">
                                <label for="hasOwnQms" class="block cursor-pointer"> 3PL Has Own QMS </label>
                                <p class="text-xs text-gray-500 mt-1">
                                    Does the third-party logistics provider have its own Quality Management System?
                                </p>
                            </div>
                        </div>

                        <div class="flex items-start space-x-3">
                            <p-checkbox formControlName="usesQncQms" [binary]="true" inputId="usesQncQms"> </p-checkbox>
                            <div class="flex-1">
                                <label for="usesQncQms" class="block cursor-pointer"> 3PL Uses Q&C QMS </label>
                                <p class="text-xs text-gray-500 mt-1">
                                    Does the third-party logistics provider use Quality & Compliance QMS?
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Temperature Monitoring</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div class="form-field">
                            <label class="block text-sm mb-1"> Monitoring Vendor </label>
                            <input
                                pInputText
                                formControlName="tempMonitoringVendor"
                                placeholder="TempTracker Inc"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1"> Report Frequency </label>
                            <p-dropdown
                                formControlName="tempMonitoringReportFrequency"
                                [options]="frequencyOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Select frequency"
                                class="w-full"
                            >
                            </p-dropdown>
                        </div>

                        <div class="md:col-span-2">
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div class="flex items-start space-x-3">
                                    <p-checkbox
                                        formControlName="tempMonitoringAutomatedAlerts"
                                        [binary]="true"
                                        inputId="tempMonitoringAutomatedAlerts"
                                    >
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label for="tempMonitoringAutomatedAlerts" class="block cursor-pointer">
                                            Automated Alerts
                                        </label>
                                        <p class="text-xs text-gray-500 mt-1">
                                            Are automated reports with alerts and alarms emailed?
                                        </p>
                                    </div>
                                </div>

                                <div class="flex items-start space-x-3">
                                    <p-checkbox
                                        formControlName="tempMonitoringClientDownloads"
                                        [binary]="true"
                                        inputId="tempMonitoringClientDownloads"
                                    >
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label for="tempMonitoringClientDownloads" class="block cursor-pointer">
                                            Client Downloads
                                        </label>
                                        <p class="text-xs text-gray-500 mt-1">
                                            Does the client download and send reports?
                                        </p>
                                    </div>
                                </div>

                                <div class="flex items-start space-x-3">
                                    <p-checkbox
                                        formControlName="tempMonitoringSelfInspection"
                                        [binary]="true"
                                        inputId="tempMonitoringSelfInspection"
                                    >
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label for="tempMonitoringSelfInspection" class="block cursor-pointer">
                                            Self Inspection
                                        </label>
                                        <p class="text-xs text-gray-500 mt-1">
                                            Is temperature monitoring reviewed during self inspection?
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Facility Management</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div class="form-field">
                            <label class="block text-sm mb-1"> Sanitation Performed By </label>
                            <input
                                pInputText
                                formControlName="sanitationPerformedBy"
                                placeholder="Warehouse staff"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1"> Sanitation Inspection Frequency </label>
                            <p-dropdown
                                formControlName="sanitationSelfInspectionFreq"
                                [options]="frequencyOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Select frequency"
                                class="w-full"
                            >
                            </p-dropdown>
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1"> Pest Control Vendor </label>
                            <input
                                pInputText
                                formControlName="pestControlVendor"
                                placeholder="Orkin"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1"> Pest Control Inspection Frequency </label>
                            <p-dropdown
                                formControlName="pestControlSelfInspectionFreq"
                                [options]="frequencyOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Select frequency"
                                class="w-full"
                            >
                            </p-dropdown>
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Temperature Control</h4>

                    <div class="space-y-4">
                        <div class="flex items-start space-x-3">
                            <p-checkbox
                                formControlName="temperatureControlled"
                                [binary]="true"
                                inputId="temperatureControlled"
                            >
                            </p-checkbox>
                            <div class="flex-1">
                                <label for="temperatureControlled" class="block cursor-pointer">
                                    Temperature Controlled
                                </label>
                                <p class="text-xs text-gray-500 mt-1">Does the warehouse have temperature control?</p>
                            </div>
                        </div>

                        <div class="form-field" *ngIf="form.get('temperatureControlled')?.value">
                            <label class="block text-sm mb-1"> Temperature Range </label>
                            <input
                                pInputText
                                formControlName="temperatureRange"
                                placeholder="15-25°C"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Certifications</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div class="space-y-4">
                            <div class="flex items-start space-x-3">
                                <p-checkbox formControlName="gmpCertified" [binary]="true" inputId="gmpCertified">
                                </p-checkbox>
                                <div class="flex-1">
                                    <label for="gmpCertified" class="block cursor-pointer"> GMP Certified </label>
                                    <p class="text-xs text-gray-500 mt-1">Does the warehouse have GMP certification?</p>
                                </div>
                            </div>

                            <div class="form-field" *ngIf="form.get('gmpCertified')?.value">
                                <label class="block text-sm mb-1"> GMP Certification Number </label>
                                <input
                                    pInputText
                                    formControlName="gmpCertificationNumber"
                                    placeholder="GMP-2024-001"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                        </div>

                        <div class="space-y-4">
                            <div class="flex items-start space-x-3">
                                <p-checkbox formControlName="gdpCertified" [binary]="true" inputId="gdpCertified">
                                </p-checkbox>
                                <div class="flex-1">
                                    <label for="gdpCertified" class="block cursor-pointer"> GDP Certified </label>
                                    <p class="text-xs text-gray-500 mt-1">Does the warehouse have GDP certification?</p>
                                </div>
                            </div>

                            <div class="form-field" *ngIf="form.get('gdpCertified')?.value">
                                <label class="block text-sm mb-1"> GDP Certification Number </label>
                                <input
                                    pInputText
                                    formControlName="gdpCertificationNumber"
                                    placeholder="GDP-2024-001"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Special Requirements</h4>

                    <div class="form-field">
                        <label class="block text-sm mb-1"> Special Handling Requirements </label>
                        <textarea
                            pTextarea
                            formControlName="specialHandlingRequirements"
                            placeholder="Cold chain storage for temperature-sensitive products"
                            rows="3"
                            class="w-full"
                            [readonly]="isReadOnly"
                        >
                        </textarea>
                    </div>
                </div>

                <div class="form-field">
                    <label class="block text-sm mb-1"> Notes </label>
                    <textarea
                        pTextarea
                        formControlName="notes"
                        placeholder="Additional notes about warehouse operations and configurations"
                        rows="4"
                        class="w-full"
                        [readonly]="isReadOnly"
                    >
                    </textarea>
                </div>
            </form>
        </div>
    `,
})
export class WarehouseDetailsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.WAREHOUSE_DETAILS;

    @ViewChild('organizationSelector') organizationSelector!: OrganizationSelectorComponent;

    private cachedInitialOrganization: any = null;
    private lastInitialDataHash: string = '';

    warehouseContacts: ContactWithRole[] = [];

    frequencyOptions = [
        { label: 'Daily', value: 'Daily' },
        { label: 'Weekly', value: 'Weekly' },
        { label: 'Bi-weekly', value: 'Bi-weekly' },
        { label: 'Monthly', value: 'Monthly' },
        { label: 'Quarterly', value: 'Quarterly' },
        { label: 'Annually', value: 'Annually' },
        { label: 'As needed', value: 'As needed' },
    ];

    storageTypeOptions = [
        { label: 'Direct Ship', value: 'DIRECT_SHIP' },
        { label: 'Third Party Warehouse', value: 'THIRD_PARTY_WAREHOUSE' },
        { label: 'Own Warehouse', value: 'OWN_WAREHOUSE' },
    ];

    createForm(): FormGroup {
        return this.fb.group({
            id: [''],
            organizationId: [''],
            warehouseName: [''],
            warehouseAddress: [''],
            warehouseWebsite: [''],
            warehouseContactId: [null],
            contacts: [[]],
            storageType: [''],
            clientImporterDelAnnex: [false],
            hasOwnQms: [false],
            usesQncQms: [false],
            tempMonitoringVendor: [''],
            tempMonitoringReportFrequency: [''],
            tempMonitoringAutomatedAlerts: [false],
            tempMonitoringClientDownloads: [false],
            tempMonitoringSelfInspection: [false],
            sanitationPerformedBy: [''],
            sanitationSelfInspectionFreq: [''],
            pestControlVendor: [''],
            pestControlSelfInspectionFreq: [''],
            temperatureControlled: [false],
            temperatureRange: [''],
            gmpCertified: [false],
            gmpCertificationNumber: [''],
            gdpCertified: [false],
            gdpCertificationNumber: [''],
            specialHandlingRequirements: [''],
            notes: [''],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();

        if (this.initialData) {
            this.form.patchValue(this.initialData);

            if (!this.form.get('storageType')?.value) {
                this.form.get('storageType')?.setValue('DIRECT_SHIP');
            }
        } else {
            this.form.get('storageType')?.setValue('DIRECT_SHIP');
        }

        this.warehouseContacts = this.buildInitialWarehouseContacts();
        this.form.patchValue({
            contacts: this.buildWarehouseContactsPayload(),
        });

        this.emitFormChange();
    }

    private getFormValidationErrors(): any {
        const errors: any = {};
        Object.keys(this.form.controls).forEach((key) => {
            const control = this.form.get(key);
            if (control && control.errors) {
                errors[key] = control.errors;
            }
        });
        return errors;
    }

    get initialOrganization(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialOrganization;
    }

    private refreshCachedValues(): void {
        this.cachedInitialOrganization = this.buildInitialOrganization();
    }

    private getInitialDataHash(): string {
        if (!this.initialData) return '';
        return JSON.stringify({
            organizationId: this.initialData.organizationId,
            organizationName: this.initialData.organizationName,
            organizationType: this.initialData.organizationType,
            organizationAddress: this.initialData.organizationAddress,
            contacts: this.initialData.contacts || [],
        });
    }

    private buildInitialOrganization(): any {
        if (this.initialData && this.initialData.organizationId) {
            if (this.initialData.organizationName) {
                return {
                    id: this.initialData.organizationId,
                    organizationName: this.initialData.organizationName,
                    organizationType: this.initialData.organizationType || '',
                    address: this.initialData.organizationAddress || '',
                };
            } else {
                return {
                    id: this.initialData.organizationId,
                };
            }
        }
        return null;
    }

    onOrganizationSelected(organization: any): void {
        if (organization && organization.id) {
            this.form.patchValue({
                organizationId: organization.id,
            });
            this.emitFormChange();
        }
    }

    onOrganizationCleared(): void {
        this.form.patchValue({
            organizationId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onOrganizationValidationChange(isValid: boolean): void {
        this.validationChange.emit(this.form.valid);
    }

    private buildInitialWarehouseContacts(): ContactWithRole[] {
        if (!this.initialData || !Array.isArray(this.initialData.contacts)) {
            return [];
        }

        return this.initialData.contacts
            .filter((c: any) => c?.id)
            .map((c: any) => ({
                id: c.id,
                fullName: c.fullName,
                email: c.email,
                phone: c.phone,
                positionTitle: c.positionTitle,
                roleDescription: c.roleDescription,
                context: c.context,
            })) as ContactWithRole[];
    }

    onWarehouseContactUpsert(contact: ContactWithRole): void {
        if (!contact?.id) {
            return;
        }

        const idx = this.warehouseContacts.findIndex((c) => c.id === contact.id);
        if (idx >= 0) {
            this.warehouseContacts = this.warehouseContacts.map((c, i) => (i === idx ? contact : c));
        } else {
            this.warehouseContacts = [...this.warehouseContacts, contact];
        }

        this.form.patchValue({
            contacts: this.buildWarehouseContactsPayload(),
        });

        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }
    onWarehouseContactCreated(contact: any): void {

        const contactData = {
            ...contact,
            id: '',
            _isNew: true,
        };

        this.form.patchValue({
            warehouseContactId: '',
        });


        const formData = this.form.value;
        formData.newContact = contactData;
        formData._isNew = !formData.id;

        this.formChange.emit(formData);
        this.validationChange.emit(this.isValid);
    }

    onWarehouseContactCleared(): void {
        this.form.patchValue({
            contacts: this.buildWarehouseContactsPayload(),
        });
        this.emitFormChange();
    }

    onWarehouseContactRemoved(contactId: string): void {
        this.warehouseContacts = this.warehouseContacts.filter((c) => c.id !== contactId);
        this.form.patchValue({
            contacts: this.buildWarehouseContactsPayload(),
        });
        this.emitFormChange();
    }

    private buildWarehouseContactsPayload(): any[] {
        return (this.warehouseContacts || [])
            .filter((c: any) => c?.id)
            .map((c: any) => {
                const isTemp = typeof c.id === 'string' && c.id.startsWith('temp-');
                const isNew = !!c._isNew || isTemp;

                if (isNew) {
                    return {
                        id: c.id,
                        _isNew: true,
                        fullName: c.fullName,
                        positionTitle: c.positionTitle,
                        email: c.email,
                        phone: c.phone,
                        roleDescription: c.roleDescription,
                        context: c.context,
                    };
                }

                return {
                    contactId: c.id,
                    _isUpdated: !!c._isUpdated,
                    fullName: c.fullName,
                    positionTitle: c.positionTitle,
                    email: c.email,
                    phone: c.phone,
                    roleDescription: c.roleDescription,
                    context: c.context,
                };
            });
    }

    private emitFormChange(): void {
        const isValid = this.validateFormBeforeSubmission();
        this.formChange.emit(this.form.value);
        this.validationChange.emit(isValid);
    }

    validateFormBeforeSubmission(): boolean {
        Object.keys(this.form.controls).forEach((key) => {
            const control = this.form.get(key);
            control?.markAsTouched();
        });

        let isValid = true;

        // Only validate if form has meaningful data (not empty initial state)
        const hasData = this.form.get('organizationId')?.value ||
            this.form.get('warehouseName')?.value ||
            this.form.get('warehouseAddress')?.value ||
            this.form.get('warehouseWebsite')?.value ||
            this.form.get('warehouseContactId')?.value;
        (Array.isArray(this.form.get('contacts')?.value) && this.form.get('contacts')?.value.length > 0);

        if (hasData) {
            const requiredFields = ['organizationId', 'warehouseName', 'storageType'];
            requiredFields.forEach((field) => {
                const control = this.form.get(field);
                if (!control?.value) {
                    control?.setErrors({ required: true });
                    isValid = false;
                }
            });
        }

        const contactsValue = this.form.get('contacts')?.value;
        if (Array.isArray(contactsValue)) {
            const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
            for (const c of contactsValue) {
                if (c?.contactId && !uuidPattern.test(c.contactId)) {
                    isValid = false;
                    break;
                }
            }
        }

        const storageType = this.form.get('storageType')?.value;
        const validStorageTypes = ['DIRECT_SHIP', 'THIRD_PARTY_WAREHOUSE', 'OWN_WAREHOUSE'];
        if (storageType && !validStorageTypes.includes(storageType)) {
            this.form.get('storageType')?.setErrors({ invalidEnum: true });
            isValid = false;
        }

        return isValid;
    }

    override get isValid(): boolean {
        return this.validateFormBeforeSubmission();
    }

    validateAndShowErrors(): void {
        Object.keys(this.form.controls).forEach((key) => {
            const control = this.form.get(key);
            control?.markAsTouched();
        });

        if (this.organizationSelector) {
            this.organizationSelector.markAsTouched();
        }
    }

    override validate(): boolean {
        const isValid = this.isValid;
        if (!isValid) {
            this.validateAndShowErrors();
        }
        return isValid;
    }
}

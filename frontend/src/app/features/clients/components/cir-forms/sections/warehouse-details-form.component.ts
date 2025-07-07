import { Component, OnInit } from '@angular/core';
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
import {
    OrganizationSelectorComponent,
    ContactSelectorComponent,
} from '../../../../../shared/components/entity-selection';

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
        ContactSelectorComponent,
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
                            [initialValue]="getInitialOrganization()"
                            (organizationSelected)="onOrganizationSelected($event)"
                            (organizationCleared)="onOrganizationCleared()"
                        />

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-1">
                                Warehouse Name
                                <span class="text-red-500">*</span>
                            </label>
                            <input
                                pInputText
                                formControlName="warehouseName"
                                placeholder="Enter warehouse name"
                                class="w-full"
                                [class.ng-invalid]="hasFieldError('warehouseName')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('warehouseName')" class="error-message">
                                {{ getFieldError('warehouseName') }}
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-1"> Warehouse Address </label>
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
                            <label class="block font-medium text-gray-700 mb-1"> Warehouse Website </label>
                            <input
                                pInputText
                                formControlName="warehouseWebsite"
                                placeholder="www.warehouse-solutions.com"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <qc-contact-selector
                            label="Warehouse Contact"
                            [disabled]="isReadOnly"
                            [initialValue]="getInitialWarehouseContact()"
                            (contactSelected)="onWarehouseContactSelected($event)"
                            (contactCleared)="onWarehouseContactCleared()"
                        />
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Quality Management</h4>

                    <div class="space-y-4">
                        <div class="flex items-start space-x-3">
                            <p-checkbox
                                formControlName="hasQualityManagementSystem"
                                [binary]="true"
                                inputId="hasQualityManagementSystem"
                                [disabled]="isReadOnly"
                            >
                            </p-checkbox>
                            <div class="flex-1">
                                <label
                                    for="hasQualityManagementSystem"
                                    class="block font-medium text-gray-700 cursor-pointer"
                                >
                                    Warehouse on Client/Importer DEL Annex
                                </label>
                                <p class="text-xs text-gray-500 mt-1">
                                    Is this warehouse listed on the client's or importer's DEL annex?
                                </p>
                            </div>
                        </div>

                        <div class="flex items-start space-x-3">
                            <p-checkbox
                                formControlName="hasOwnQms"
                                [binary]="true"
                                inputId="hasOwnQms"
                                [disabled]="isReadOnly"
                            >
                            </p-checkbox>
                            <div class="flex-1">
                                <label for="hasOwnQms" class="block font-medium text-gray-700 cursor-pointer">
                                    3PL Has Own QMS
                                </label>
                                <p class="text-xs text-gray-500 mt-1">
                                    Does the third-party logistics provider have its own Quality Management System?
                                </p>
                            </div>
                        </div>

                        <div class="flex items-start space-x-3">
                            <p-checkbox
                                formControlName="usesQncQms"
                                [binary]="true"
                                inputId="usesQncQms"
                                [disabled]="isReadOnly"
                            >
                            </p-checkbox>
                            <div class="flex-1">
                                <label for="usesQncQms" class="block font-medium text-gray-700 cursor-pointer">
                                    3PL Uses Q&C QMS
                                </label>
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
                            <label class="block font-medium text-gray-700 mb-1"> Monitoring Vendor </label>
                            <input
                                pInputText
                                formControlName="tempMonitoringVendor"
                                placeholder="TempTracker Inc"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-1"> Report Frequency </label>
                            <p-dropdown
                                formControlName="tempMonitoringReportFrequency"
                                [options]="frequencyOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Select frequency"
                                class="w-full"
                                [disabled]="isReadOnly"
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
                                        [disabled]="isReadOnly"
                                    >
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label
                                            for="tempMonitoringAutomatedAlerts"
                                            class="block font-medium text-gray-700 cursor-pointer"
                                        >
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
                                        [disabled]="isReadOnly"
                                    >
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label
                                            for="tempMonitoringClientDownloads"
                                            class="block font-medium text-gray-700 cursor-pointer"
                                        >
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
                                        [disabled]="isReadOnly"
                                    >
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label
                                            for="tempMonitoringSelfInspection"
                                            class="block font-medium text-gray-700 cursor-pointer"
                                        >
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
                            <label class="block font-medium text-gray-700 mb-1"> Sanitation Performed By </label>
                            <input
                                pInputText
                                formControlName="sanitationPerformedBy"
                                placeholder="Warehouse staff"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-1">
                                Sanitation Inspection Frequency
                            </label>
                            <p-dropdown
                                formControlName="sanitationSelfInspectionFreq"
                                [options]="frequencyOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Select frequency"
                                class="w-full"
                                [disabled]="isReadOnly"
                            >
                            </p-dropdown>
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-1"> Pest Control Vendor </label>
                            <input
                                pInputText
                                formControlName="pestControlVendor"
                                placeholder="Orkin"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block font-medium text-gray-700 mb-1">
                                Pest Control Inspection Frequency
                            </label>
                            <p-dropdown
                                formControlName="pestControlSelfInspectionFreq"
                                [options]="frequencyOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Select frequency"
                                class="w-full"
                                [disabled]="isReadOnly"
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
                                formControlName="hasTemperatureControl"
                                [binary]="true"
                                inputId="hasTemperatureControl"
                                [disabled]="isReadOnly"
                            >
                            </p-checkbox>
                            <div class="flex-1">
                                <label
                                    for="hasTemperatureControl"
                                    class="block font-medium text-gray-700 cursor-pointer"
                                >
                                    Temperature Controlled
                                </label>
                                <p class="text-xs text-gray-500 mt-1">Does the warehouse have temperature control?</p>
                            </div>
                        </div>

                        <div class="form-field" *ngIf="form.get('hasTemperatureControl')?.value">
                            <label class="block font-medium text-gray-700 mb-1"> Temperature Range </label>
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
                                <p-checkbox
                                    formControlName="hasGmpCertification"
                                    [binary]="true"
                                    inputId="hasGmpCertification"
                                    [disabled]="isReadOnly"
                                >
                                </p-checkbox>
                                <div class="flex-1">
                                    <label
                                        for="hasGmpCertification"
                                        class="block font-medium text-gray-700 cursor-pointer"
                                    >
                                        GMP Certified
                                    </label>
                                    <p class="text-xs text-gray-500 mt-1">Does the warehouse have GMP certification?</p>
                                </div>
                            </div>

                            <div class="form-field" *ngIf="form.get('hasGmpCertification')?.value">
                                <label class="block font-medium text-gray-700 mb-1"> GMP Certification Number </label>
                                <input
                                    pInputText
                                    formControlName="gmpCertificationDetails"
                                    placeholder="GMP-2024-001"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                        </div>

                        <div class="space-y-4">
                            <div class="flex items-start space-x-3">
                                <p-checkbox
                                    formControlName="hasGdpCertification"
                                    [binary]="true"
                                    inputId="hasGdpCertification"
                                    [disabled]="isReadOnly"
                                >
                                </p-checkbox>
                                <div class="flex-1">
                                    <label
                                        for="hasGdpCertification"
                                        class="block font-medium text-gray-700 cursor-pointer"
                                    >
                                        GDP Certified
                                    </label>
                                    <p class="text-xs text-gray-500 mt-1">Does the warehouse have GDP certification?</p>
                                </div>
                            </div>

                            <div class="form-field" *ngIf="form.get('hasGdpCertification')?.value">
                                <label class="block font-medium text-gray-700 mb-1"> GDP Certification Number </label>
                                <input
                                    pInputText
                                    formControlName="gdpCertificationDetails"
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
                        <label class="block font-medium text-gray-700 mb-1"> Special Handling Requirements </label>
                        <textarea
                            pTextarea
                            formControlName="specialHandlingDetails"
                            placeholder="Cold chain storage for temperature-sensitive products"
                            rows="3"
                            class="w-full"
                            [readonly]="isReadOnly"
                        >
                        </textarea>
                    </div>
                </div>

                <div class="form-field">
                    <label class="block font-medium text-gray-700 mb-1"> Notes </label>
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

    frequencyOptions = [
        { label: 'Daily', value: 'Daily' },
        { label: 'Weekly', value: 'Weekly' },
        { label: 'Monthly', value: 'Monthly' },
        { label: 'Quarterly', value: 'Quarterly' },
        { label: 'Semi-annually', value: 'Semi-annually' },
        { label: 'Annually', value: 'Annually' },
    ];

    createForm(): FormGroup {
        return this.fb.group({
            organizationId: [''],
            warehouseName: ['', [Validators.required, Validators.maxLength(255)]],
            warehouseAddress: ['', [Validators.maxLength(500)]],
            warehouseWebsite: ['', [Validators.maxLength(255)]],
            warehouseContactId: [''],
            hasQualityManagementSystem: [false],
            qualityManagementDetails: ['', [Validators.maxLength(1000)]],
            hasTemperatureMonitoring: [false],
            temperatureMonitoringFrequency: [''],
            temperatureControlDetails: ['', [Validators.maxLength(1000)]],
            hasSanitationProcedures: [false],
            sanitationFrequency: [''],
            sanitationDetails: ['', [Validators.maxLength(1000)]],
            hasPestControlProcedures: [false],
            pestControlFrequency: [''],
            pestControlDetails: ['', [Validators.maxLength(1000)]],
            hasTemperatureControl: [false],
            temperatureRange: ['', [Validators.maxLength(100)]],
            temperatureControlType: ['', [Validators.maxLength(255)]],
            hasGmpCertification: [false],
            gmpCertificationDetails: ['', [Validators.maxLength(500)]],
            hasGdpCertification: [false],
            gdpCertificationDetails: ['', [Validators.maxLength(500)]],
            hasOtherCertifications: [false],
            otherCertificationsDetails: ['', [Validators.maxLength(500)]],
            hasSpecialHandlingRequirements: [false],
            specialHandlingDetails: ['', [Validators.maxLength(1000)]],
            notes: ['', [Validators.maxLength(2000)]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }

    getInitialOrganization(): any {
        if (this.initialData && this.initialData.organizationId) {
            return {
                id: this.initialData.organizationId,
                organizationName: this.initialData.organizationName || 'Unknown Organization',
                organizationType: this.initialData.organizationType || '',
                address: this.initialData.organizationAddress || '',
            };
        }
        return null;
    }

    onOrganizationSelected(organization: any): void {
        this.form.patchValue({
            organizationId: organization.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onOrganizationCleared(): void {
        this.form.patchValue({
            organizationId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    getInitialWarehouseContact(): any {
        if (this.initialData && this.initialData.warehouseContactId) {
            return {
                id: this.initialData.warehouseContactId,
                fullName: this.initialData.warehouseContactName || 'Unknown Contact',
            };
        }
        return null;
    }

    onWarehouseContactSelected(contact: any): void {
        this.form.patchValue({
            warehouseContactId: contact.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onWarehouseContactCleared(): void {
        this.form.patchValue({
            warehouseContactId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }
}

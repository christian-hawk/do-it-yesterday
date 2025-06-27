import { Component, OnInit, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { CalendarModule } from 'primeng/calendar';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ActivityType, GeneralOverviewType, ServicesProvidedType, StorageType } from '@qc/shared/enums';

@Component({
    selector: 'qc-basic-information-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        CalendarModule,
        TextareaModule,
        CheckboxModule,
        SelectModule,
    ],
    template: `
        <div class="space-y-6">
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6 border-b border-gray-200">
                    <h3 class="text-xl font-semibold text-gray-800">Basic Information</h3>
                    <p class=" opacity-40">Enter the details about the client and this record</p>
                </div>

                <div class="p-6">
                    <form [formGroup]="form" class="space-y-6">
                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1" for="clientName">
                                Client Name *
                            </label>
                            <input
                                pInputText
                                id="clientName"
                                formControlName="clientName"
                                placeholder="e.g., ACME Pharmaceuticals Canada Inc."
                                class="w-full"
                                [class.ng-invalid]="hasFieldError('clientName')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('clientName')" class="error-message">
                                {{ getFieldError('clientName') }}
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1" for="documentNumber">
                                    Document Number *
                                </label>
                                <input
                                    pInputText
                                    id="documentNumber"
                                    formControlName="documentNumber"
                                    placeholder="e.g., QR-043-5"
                                    class="w-full"
                                    [class.ng-invalid]="hasFieldError('documentNumber')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('documentNumber')" class="error-message">
                                    {{ getFieldError('documentNumber') }}
                                </div>
                            </div>

                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1" for="servicesProvidedByQc">
                                    Services Provided by Q&C *
                                </label>
                                <p-select
                                    id="servicesProvidedByQc"
                                    formControlName="servicesProvidedByQc"
                                    [options]="servicesProvidedOptions"
                                    placeholder="Select service type"
                                    class="w-full"
                                    [class.ng-invalid]="hasFieldError('servicesProvidedByQc')"
                                    [disabled]="isReadOnly"
                                >
                                </p-select>
                                <div *ngIf="getFieldError('servicesProvidedByQc')" class="error-message">
                                    {{ getFieldError('servicesProvidedByQc') }}
                                </div>
                            </div>

                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1" for="asOfDate">
                                    As of Date *
                                </label>
                                <p-calendar
                                    inputId="asOfDate"
                                    formControlName="asOfDate"
                                    dateFormat="yy-mm-dd"
                                    placeholder="Select date"
                                    [showIcon]="true"
                                    styleClass="w-full"
                                    [class.ng-invalid]="hasFieldError('asOfDate')"
                                    [readonlyInput]="isReadOnly"
                                >
                                </p-calendar>
                                <div *ngIf="getFieldError('asOfDate')" class="error-message">
                                    {{ getFieldError('asOfDate') }}
                                </div>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1" for="productStorageType">
                                    Product Storage Type *
                                </label>
                                <p-select
                                    id="productStorageType"
                                    formControlName="productStorageType"
                                    [options]="storageTypeOptions"
                                    placeholder="Select storage type"
                                    class="w-full"
                                    [class.ng-invalid]="hasFieldError('productStorageType')"
                                    [disabled]="isReadOnly"
                                >
                                </p-select>
                                <div *ngIf="getFieldError('productStorageType')" class="error-message">
                                    {{ getFieldError('productStorageType') }}
                                </div>
                            </div>
                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1" for="qualityManualRef">
                                    Quality Manual Reference
                                </label>
                                <input
                                    pInputText
                                    id="qualityManualRef"
                                    formControlName="qualityManualRef"
                                    placeholder="e.g., QM-DOC-12345"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1" for="clientAddress">
                                Address
                            </label>
                            <textarea
                                pTextarea
                                id="clientAddress"
                                formControlName="clientAddress"
                                placeholder="e.g., 123 Business Parkway, Suite 400, Toronto, ON M1A 1A1, Canada"
                                rows="3"
                                class="w-full"
                                [readonly]="isReadOnly"
                            >
                            </textarea>
                        </div>

                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1" for="clientWebsite">
                                Website
                            </label>
                            <input
                                pInputText
                                id="clientWebsite"
                                formControlName="clientWebsite"
                                placeholder="e.g., www.acmepharma.com/canada/"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <!-- General Overview Section -->
                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-medium text-gray-800 mb-1">General Overview</h4>
                            <p class=" opacity-40 mb-6">Select all product types that apply to this client</p>

                            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                <div
                                    *ngFor="let overviewType of generalOverviewTypes"
                                    class="flex items-start space-x-3"
                                >
                                    <p-checkbox
                                        [formControlName]="'generalOverview_' + overviewType.value"
                                        [binary]="true"
                                        [inputId]="'generalOverview_' + overviewType.value"
                                        [disabled]="isReadOnly"
                                    >
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label
                                            [for]="'generalOverview_' + overviewType.value"
                                            class="block  font-medium text-gray-700 cursor-pointer"
                                        >
                                            {{ overviewType.label }}
                                        </label>
                                        <p class="text-xs text-gray-500 mt-1" *ngIf="overviewType.description">
                                            {{ overviewType.description }}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div class="form-field mt-6">
                                <label class="block  font-medium text-gray-700 mb-1" for="generalOverviewNotes">
                                    Notes
                                </label>
                                <textarea
                                    pTextarea
                                    id="generalOverviewNotes"
                                    formControlName="generalOverviewNotes"
                                    placeholder="General notes about the client setup, systems, and processes"
                                    rows="4"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                >
                                </textarea>
                            </div>
                        </div>

                        <!-- Licensable Activities Section -->
                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-medium text-gray-800 mb-1">Licensable Activities</h4>
                            <p class=" opacity-40 mb-6">
                                Select all activities that the client is licensed to perform
                            </p>

                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div
                                    *ngFor="let activityType of licensableActivityTypes"
                                    class="flex items-start space-x-3"
                                >
                                    <p-checkbox
                                        [formControlName]="'licensableActivity_' + activityType.value"
                                        [binary]="true"
                                        [inputId]="'licensableActivity_' + activityType.value"
                                        [disabled]="isReadOnly"
                                    >
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label
                                            [for]="'licensableActivity_' + activityType.value"
                                            class="block  font-medium text-gray-700 cursor-pointer"
                                        >
                                            {{ activityType.label }}
                                        </label>
                                        <p class="text-xs text-gray-500 mt-1" *ngIf="activityType.description">
                                            {{ activityType.description }}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    `,
})
export class BasicInformationFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.BASIC_INFORMATION;

    generalOverviewTypes = [
        { value: GeneralOverviewType.OTC_DRUG, label: 'OTC Drug', description: 'Over-the-counter medications' },
        {
            value: GeneralOverviewType.PRESCRIPTION_DRUG_LIST,
            label: 'Prescription Drug List',
            description: 'Prescription medications requiring a prescription',
        },
        {
            value: GeneralOverviewType.CONTROLLED_DRUG,
            label: 'Controlled Drug',
            description: 'Controlled substances',
        },
        { value: GeneralOverviewType.NARCOTICS, label: 'Narcotics', description: 'Narcotic drugs and preparations' },
        {
            value: GeneralOverviewType.NATURAL_HEALTH_PRODUCT,
            label: 'Natural Health Product',
            description: 'Natural health products (NHPs)',
        },
        {
            value: GeneralOverviewType.MEDICAL_DEVICE,
            label: 'Medical Device',
            description: 'Medical devices and instruments',
        },
        {
            value: GeneralOverviewType.SCHEDULE_D_BIOLOGIC_VACCINE,
            label: 'Schedule D Biologic/Vaccine',
            description: 'Biological products and vaccines',
        },
        {
            value: GeneralOverviewType.SPECIAL_ACCESS_PROGRAM,
            label: 'Special Access Program',
            description: 'Special access programme products',
        },
        {
            value: GeneralOverviewType.NON_PRESCRIPTION_DRUGS_NOT_SUBJECT_TO_TESTING,
            label: 'Non-Prescription Drugs (Not Subject to Testing)',
            description: 'Non-prescription drugs exempt from testing requirements',
        },
        {
            value: GeneralOverviewType.ETHICAL_DRUG,
            label: 'Ethical Drug',
            description: 'Ethical pharmaceutical products',
        },
        {
            value: GeneralOverviewType.SCHEDULE_C_RADIOPHARMACEUTICAL,
            label: 'Schedule C Radiopharmaceutical',
            description: 'Radiopharmaceutical products',
        },
        {
            value: GeneralOverviewType.DISINFECTANT_DRUG,
            label: 'Disinfectant Drug',
            description: 'Disinfectant and antiseptic products',
        },
        { value: GeneralOverviewType.PRECURSOR, label: 'Precursor', description: 'Precursor chemicals' },
    ];

    licensableActivityTypes = [
        { value: ActivityType.IMPORTER, label: 'Importer', description: 'Import pharmaceutical products into Canada' },
        { value: ActivityType.DISTRIBUTOR, label: 'Distributor', description: 'Distribute pharmaceutical products' },
        { value: ActivityType.WHOLESALER, label: 'Wholesaler', description: 'Wholesale pharmaceutical products' },
        {
            value: ActivityType.PACKAGER_LABELLER,
            label: 'Packager/Labeller',
            description: 'Package and label pharmaceutical products',
        },
        {
            value: ActivityType.NA_MARKETING_COMPANY_ONLY,
            label: 'NA Marketing Company Only',
            description: 'Marketing authorization holder without physical operations',
        },
    ];

    servicesProvidedOptions = [
        { label: 'Quality Control Officer (QCO) services', value: ServicesProvidedType.QCO_SERVICES },
        {
            label: 'Quality Assurance and Regulatory Affairs support',
            value: ServicesProvidedType.QA_REGULATORY_SUPPORT,
        },
        {
            label: 'Full regulatory compliance and quality oversight',
            value: ServicesProvidedType.FULL_REGULATORY_COMPLIANCE,
        },
        { label: 'Custom services', value: ServicesProvidedType.CUSTOM_SERVICES },
    ];

    storageTypeOptions = [
        { label: 'Direct Ship', value: StorageType.DIRECT_SHIP },
        { label: '3PL Warehouse', value: StorageType.THIRD_PARTY_WAREHOUSE },
        { label: 'Own Warehouse', value: StorageType.OWN_WAREHOUSE },
    ];

    constructor(fb: FormBuilder) {
        super(fb);
    }

    createForm(): FormGroup {
        const formControls: any = {
            documentNumber: ['', [Validators.required, Validators.maxLength(50)]],
            clientName: ['', [Validators.required, Validators.maxLength(255)]],
            clientAddress: ['', [Validators.maxLength(500)]],
            clientWebsite: ['', [Validators.maxLength(255)]],
            asOfDate: ['', [Validators.required]],
            servicesProvidedByQc: ['', [Validators.required]],
            generalOverviewNotes: [''],
            qualityManualRef: ['', [Validators.maxLength(255)]],
            productStorageType: ['', [Validators.required]],
        };

        // Initialize arrays if they don't exist
        if (!this.generalOverviewTypes) {
            this.generalOverviewTypes = [
                { value: GeneralOverviewType.OTC_DRUG, label: 'OTC Drug', description: 'Over-the-counter medications' },
                {
                    value: GeneralOverviewType.PRESCRIPTION_DRUG_LIST,
                    label: 'Prescription Drug List',
                    description: 'Prescription medications requiring a prescription',
                },
                {
                    value: GeneralOverviewType.CONTROLLED_DRUG,
                    label: 'Controlled Drug',
                    description: 'Controlled substances under the Controlled Drugs and Substances Act',
                },
                {
                    value: GeneralOverviewType.NARCOTICS,
                    label: 'Narcotics',
                    description: 'Narcotic drugs and preparations',
                },
                {
                    value: GeneralOverviewType.NATURAL_HEALTH_PRODUCT,
                    label: 'Natural Health Product',
                    description: 'Natural health products (NHPs)',
                },
                {
                    value: GeneralOverviewType.MEDICAL_DEVICE,
                    label: 'Medical Device',
                    description: 'Medical devices and instruments',
                },
                {
                    value: GeneralOverviewType.SCHEDULE_D_BIOLOGIC_VACCINE,
                    label: 'Schedule D Biologic/Vaccine',
                    description: 'Biological products and vaccines',
                },
                {
                    value: GeneralOverviewType.SPECIAL_ACCESS_PROGRAM,
                    label: 'Special Access Program',
                    description: 'Special access programme products',
                },
                {
                    value: GeneralOverviewType.NON_PRESCRIPTION_DRUGS_NOT_SUBJECT_TO_TESTING,
                    label: 'Non-Prescription Drugs (Not Subject to Testing)',
                    description: 'Non-prescription drugs exempt from testing requirements',
                },
                {
                    value: GeneralOverviewType.ETHICAL_DRUG,
                    label: 'Ethical Drug',
                    description: 'Ethical pharmaceutical products',
                },
                {
                    value: GeneralOverviewType.SCHEDULE_C_RADIOPHARMACEUTICAL,
                    label: 'Schedule C Radiopharmaceutical',
                    description: 'Radiopharmaceutical products',
                },
                {
                    value: GeneralOverviewType.DISINFECTANT_DRUG,
                    label: 'Disinfectant Drug',
                    description: 'Disinfectant and antiseptic products',
                },
                { value: GeneralOverviewType.PRECURSOR, label: 'Precursor', description: 'Precursor chemicals' },
            ];
        }

        if (!this.licensableActivityTypes) {
            this.licensableActivityTypes = [
                {
                    value: ActivityType.IMPORTER,
                    label: 'Importer',
                    description: 'Import pharmaceutical products into Canada',
                },
                {
                    value: ActivityType.DISTRIBUTOR,
                    label: 'Distributor',
                    description: 'Distribute pharmaceutical products',
                },
                {
                    value: ActivityType.WHOLESALER,
                    label: 'Wholesaler',
                    description: 'Wholesale pharmaceutical products',
                },
                {
                    value: ActivityType.PACKAGER_LABELLER,
                    label: 'Packager/Labeller',
                    description: 'Package and label pharmaceutical products',
                },
                {
                    value: ActivityType.NA_MARKETING_COMPANY_ONLY,
                    label: 'NA Marketing Company Only',
                    description: 'Marketing authorization holder without physical operations',
                },
            ];
        }

        // Add general overview checkboxes
        this.generalOverviewTypes.forEach((type) => {
            formControls[`generalOverview_${type.value}`] = [false];
        });

        // Add licensable activity checkboxes
        this.licensableActivityTypes.forEach((type) => {
            formControls[`licensableActivity_${type.value}`] = [false];
        });

        return this.fb.group(formControls);
    }

    override ngOnInit(): void {
        super.ngOnInit();

        if (!this.initialData?.asOfDate) {
            this.form.patchValue({
                asOfDate: new Date(),
            });
        }
    }
}

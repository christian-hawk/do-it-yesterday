import { Component, OnInit, Output, EventEmitter, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { CalendarModule } from 'primeng/calendar';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { MultiSelectModule } from 'primeng/multiselect';
import { ButtonModule } from 'primeng/button';
import { ContactSelectorComponent } from '../../../../../shared/components/entity-selection/contact-selector.component';
import { EntityCacheService } from '../../../../../core/services/entity-cache.service';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import {
    GeneralOverviewType,
    ActivityType,
    ServicesProvidedType,
    StorageType,
    DocumentControlType
} from '@qc/shared/enums';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';

@Component({
    selector: 'qc-basic-information-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        FormsModule,
        InputTextModule,
        CalendarModule,
        TextareaModule,
        CheckboxModule,
        SelectModule,
        AutoCompleteModule,
        ButtonModule,
        ContactSelectorComponent,
        MultiSelectModule,
    ],
    template: `
        <div class="space-y-6">
            <div class="border border-neutral-150 rounded-lg shadow-qc">
                <div class="p-6 border-b border-gray-200">
                    <h3 class="text-2xl font-semibold">Basic Information</h3>
                    <p class=" opacity-40">Enter the details about the client and this record</p>
                </div>

                <div class="p-6">
                    <form [formGroup]="form" class="space-y-6">
                        <div class="form-field">
                            <label class="block text-sm mb-1" for="clientName"> Client Name * </label>
                            <input
                                pInputText
                                id="clientName"
                                formControlName="clientName"
                                placeholder="e.g., ACME Pharmaceuticals Canada Inc."
                                class="w-full"
                                [class.border-red-500]="hasFieldError('clientName')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('clientName')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('clientName') }}
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div class="form-field">
                                <label class="block text-sm mb-1" for="documentNumber"> Document Number * </label>
                                <div class="relative">
                                    <input
                                        pInputText
                                        id="documentNumber"
                                        formControlName="documentNumber"
                                        placeholder="e.g., QR-043-5"
                                        class="w-full"
                                        [class.border-red-500]="
                                            (hasFieldError('documentNumber') ||
                                                form.get('documentNumber')?.hasError('documentNumberExists')) &&
                                            !documentNumberCheckInProgress
                                        "
                                        [class]="
                                            documentNumberCheckInProgress
                                                ? 'w-full border-yellow-300 focus:border-yellow-500'
                                                : 'w-full'
                                        "
                                        [readonly]="isReadOnly"
                                    />
                                    <div
                                        *ngIf="documentNumberCheckInProgress"
                                        class="absolute right-2 top-1/2 transform -translate-y-1/2"
                                    >
                                        <i class="pi pi-spinner pi-spin text-gray-400"></i>
                                    </div>
                                </div>
                                <div
                                    *ngIf="getDocumentNumberErrorMessage()"
                                    class="text-rose-500 text-xs flex items-center gap-1 mt-1"
                                >
                                    <i
                                        *ngIf="form.get('documentNumber')?.hasError('documentNumberExists')"
                                        class="pi pi-exclamation-triangle text-red-500"
                                    ></i>
                                    <i
                                        *ngIf="
                                            !form.get('documentNumber')?.hasError('documentNumberExists') &&
                                            getFieldError('documentNumber')
                                        "
                                        class="pi pi-info-circle text-red-500"
                                    ></i>
                                    <span>{{ getDocumentNumberErrorMessage() }}</span>
                                </div>
                            </div>

                            <div class="form-field">
                                <label class="block text-sm mb-1" for="servicesProvidedByQc">
                                    Services Provided by Q&C *
                                </label>
                                <p-select
                                    id="servicesProvidedByQc"
                                    formControlName="servicesProvidedByQc"
                                    [options]="servicesProvidedOptions"
                                    placeholder="Select service type"
                                    class="w-full"
                                    [class.border-red-500]="hasFieldError('servicesProvidedByQc')"
                                    [disabled]="isReadOnly"
                                >
                                </p-select>
                                <div *ngIf="getFieldError('servicesProvidedByQc')" class="text-rose-500 text-sm mt-1">
                                    {{ getFieldError('servicesProvidedByQc') }}
                                </div>
                            </div>

                            <div class="form-field">
                                <label class="block text-sm mb-1" for="asOfDate"> As of Date * </label>
                                <p-calendar
                                    inputId="asOfDate"
                                    formControlName="asOfDate"
                                    dateFormat="yy-mm-dd"
                                    placeholder="Select date"
                                    [showIcon]="true"
                                    styleClass="w-full"
                                    [class.border-red-500]="hasFieldError('asOfDate')"
                                    [readonlyInput]="isReadOnly"
                                >
                                </p-calendar>
                                <div *ngIf="getFieldError('asOfDate')" class="text-rose-500 text-sm mt-1">
                                    {{ getFieldError('asOfDate') }}
                                </div>
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1" for="clientAddress"> Address </label>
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
                            <label class="block text-sm mb-1" for="clientWebsite"> Website </label>
                            <input
                                pInputText
                                id="clientWebsite"
                                formControlName="clientWebsite"
                                placeholder="e.g., www.acmepharma.com/canada/"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1" for="mahHolder"> Market Authorization Holder (MAH) </label>
                            <p-select
                                id="mahHolder"
                                formControlName="mahHolder"
                                [options]="mahHolderOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Select option"
                                class="w-full"
                                [disabled]="isReadOnly"
                            >
                            </p-select>
                        </div>

                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-semibold mb-1">Product Storage Configuration</h4>
                            <p class="opacity-50 mb-6 font-light text-sm">
                                Select all storage types that apply to this client
                            </p>

                            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                <div
                                    *ngFor="let storageType of productStorageTypes"
                                    class="flex items-center space-x-3"
                                >
                                    <p-checkbox
                                        [formControlName]="'productStorage_' + storageType.value"
                                        [binary]="true"
                                        [inputId]="'productStorage_' + storageType.value"
                                        [disabled]="isReadOnly"
                                        class="flex items-center"
                                    />
                                    <div class="flex-1">
                                        <label
                                            [for]="'productStorage_' + storageType.value"
                                            class="block cursor-pointer"
                                        >
                                            {{ storageType.label }}
                                        </label>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-semibold mb-1">General Overview</h4>
                            <p class="opacity-50 mb-6 font-light text-sm">
                                Select all product types that apply to this client
                            </p>

                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div
                                    *ngFor="let overviewType of generalOverviewTypes"
                                    class="flex items-start space-x-3"
                                >
                                    <p-checkbox
                                        [formControlName]="'generalOverview_' + overviewType.value"
                                        [binary]="true"
                                        [inputId]="'generalOverview_' + overviewType.value"
                                        [disabled]="isReadOnly"
                                    />
                                    <div class="flex-1">
                                        <label
                                            [for]="'generalOverview_' + overviewType.value"
                                            class="block   cursor-pointer"
                                        >
                                            {{ overviewType.label }}
                                        </label>
                                        <p class="text-sm text-gray-500 mt-1">{{ overviewType.description }}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-semibold mb-1">Licensable Activities</h4>
                            <p class="opacity-50 mb-6 font-light text-sm">
                                Select all activities that apply to this client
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
                                    />
                                    <div class="flex-1">
                                        <label
                                            [for]="'licensableActivity_' + activityType.value"
                                            class="block   cursor-pointer"
                                        >
                                            {{ activityType.label }}
                                        </label>
                                        <p class="text-sm text-gray-500 mt-1">{{ activityType.description }}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-semibold mb-1">Client Quality Manual</h4>
                            <p class="opacity-50 mb-6 font-light text-sm">
                                Configure Client Quality Manual settings for this client
                            </p>

                            <div class="form-field">
                                <label class="block text-sm mb-1" for="clientQualityManualReferenceNumber">
                                    Reference Number (As per QR-004)
                                </label>
                                <input
                                    pInputText
                                    id="clientQualityManualReferenceNumber"
                                    formControlName="clientQualityManualReferenceNumber"
                                    placeholder="e.g., QM32"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>

                            <div class="form-field mt-4">
                                <label class="block text-sm mb-1" for="documentControlType">
                                    Document Control to send to Client?
                                </label>
                                <p-select
                                    id="documentControlType"
                                    formControlName="documentControlType"
                                    [options]="documentControlOptions"
                                    optionValue="value"
                                    optionLabel="label"
                                    placeholder="Select option"
                                    class="w-full"
                                    [disabled]="isReadOnly"
                                >
                                </p-select>
                            </div>

                            <div  class="mt-4">
                                <qc-contact-selector
                                    label="Contact"
                                    [showCreateButton]="true"
                                    [disabled]="isReadOnly"
                                    [initialValue]="initialDocumentControlContact"
                                    (contactSelected)="onDocumentControlContactSelected($event)"
                                    (contactCleared)="onDocumentControlContactCleared()"
                                    (validationChange)="onDocumentControlContactValidationChange($event)"
                                    #documentControlContactSelector
                                />
                            </div>
                        </div>

                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-semibold mb-1">Client/3PL SOP Training</h4>
                            <p class="opacity-50 mb-6 font-light text-sm">
                                Specify how training is delivered and who arranges it
                            </p>

                            <div class="space-y-6">
                                <div>
                                    <div class="flex items-center space-x-3">
                                        <p-checkbox
                                            formControlName="sopTrainingProvided"
                                            [binary]="true"
                                            inputId="sopTrainingProvided"
                                            class="flex items-center"
                                            [disabled]="isReadOnly"
                                        />
                                        <label for="sopTrainingProvided" class="block cursor-pointer">
                                            Does Q&C provide SOP training to client?
                                        </label>
                                    </div>
                                </div>

                                <div>
                                    <div class="flex gap-6">
                                        <div class="flex items-center space-x-3">
                                            <p-checkbox
                                                formControlName="sopTrainingDeliveryElectronically"
                                                [binary]="true"
                                                inputId="sopTrainingDeliveryElectronically"
                                                class="flex items-center"
                                                [disabled]="isReadOnly"
                                            />
                                            <label for="sopTrainingDeliveryElectronically" class="block cursor-pointer">
                                                Electronically
                                            </label>
                                        </div>
                                        <div class="flex items-center space-x-3">
                                            <p-checkbox
                                                formControlName="sopTrainingDeliveryOnsite"
                                                [binary]="true"
                                                inputId="sopTrainingDeliveryOnsite"
                                                class="flex items-center"
                                                [disabled]="isReadOnly"
                                            />
                                            <label for="sopTrainingDeliveryOnsite" class="block cursor-pointer">
                                                Onsite
                                            </label>
                                        </div>
                                    </div>
                                </div>

                                <div class="form-field">
                                    <label class="block text-sm mb-1" for="sopTrainingArrangedBy">
                                        Who sends/arranges the training?
                                    </label>
                                    <input
                                        pInputText
                                        id="sopTrainingArrangedBy"
                                        formControlName="sopTrainingArrangedBy"
                                        placeholder="e.g., QCO"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                </div>
                            </div>
                        </div>

                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-semibold mb-1">Client/3PL GMP Training</h4>
                            <p class="opacity-50 mb-6 font-light text-sm">
                                Specify how GMP training is delivered and who arranges it
                            </p>

                            <div class="space-y-6">
                                <div>
                                    <div class="flex items-center space-x-3">
                                        <p-checkbox
                                            formControlName="gmpTrainingProvided"
                                            [binary]="true"
                                            inputId="gmpTrainingProvided"
                                            class="flex items-center"
                                            [disabled]="isReadOnly"
                                        />
                                        <label for="gmpTrainingProvided" class="block cursor-pointer">
                                            Does Q&C provide GMP training to client?
                                        </label>
                                    </div>
                                </div>

                                <div>
                                    <div class="flex gap-6">
                                        <div class="flex items-center space-x-3">
                                            <p-checkbox
                                                formControlName="gmpTrainingDeliveryElectronically"
                                                [binary]="true"
                                                inputId="gmpTrainingDeliveryElectronically"
                                                class="flex items-center"
                                                [disabled]="isReadOnly"
                                            />
                                            <label for="gmpTrainingDeliveryElectronically" class="block cursor-pointer">
                                                Electronically
                                            </label>
                                        </div>
                                        <div class="flex items-center space-x-3">
                                            <p-checkbox
                                                formControlName="gmpTrainingDeliveryOnsite"
                                                [binary]="true"
                                                inputId="gmpTrainingDeliveryOnsite"
                                                class="flex items-center"
                                                [disabled]="isReadOnly"
                                            />
                                            <label for="gmpTrainingDeliveryOnsite" class="block cursor-pointer">
                                                Onsite
                                            </label>
                                        </div>
                                    </div>
                                </div>

                                <div class="form-field">
                                    <label class="block text-sm mb-1" for="gmpTrainingArrangedBy">
                                        Who sends/arranges the training?
                                    </label>
                                    <input
                                        pInputText
                                        id="gmpTrainingArrangedBy"
                                        formControlName="gmpTrainingArrangedBy"
                                        placeholder="e.g., QCO"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                </div>
                            </div>
                        </div>

                        <div class="border-t border-t-gray-200 pt-4 mt-10">
                            <div class="form-field mt-6">
                                <label class="block text-sm mb-1" for="generalOverviewNotes"> Notes </label>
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
                    </form>
                </div>
            </div>
        </div>
    `,
})
export class BasicInformationFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.BASIC_INFORMATION;

    @ViewChild('documentControlContactSelector') documentControlContactSelector!: ContactSelectorComponent;

    private clientRecordsService = inject(ClientRecordsService);

    documentNumberCheckInProgress = false;

    private cachedInitialDocumentControlContact: any = null;
    private lastFormControlValueHash: string = '';

    generalOverviewTypes = [
        { value: GeneralOverviewType.OTC_DRUG, label: 'OTC Drug', description: 'Over-the-counter medications' },
        {
            value: GeneralOverviewType.NON_PRESCRIPTION_DRUGS_NOT_SUBJECT_TO_TESTING,
            label: 'Non-Prescription Drugs (Not Subject to Testing)',
            description: 'Non-prescription drugs exempt from testing requirements',
        },
        {
            value: GeneralOverviewType.PRESCRIPTION_DRUG_LIST,
            label: 'Prescription Drug List',
            description: 'Prescription medications requiring a prescription',
        },
        {
            value: GeneralOverviewType.ETHICAL_DRUG,
            label: 'Ethical Drug',
            description: 'Ethical pharmaceutical products',
        },
        {
            value: GeneralOverviewType.VETERINARY_DRUG,
            label: 'Veterinary Drug',
            description: 'Veterinary pharmaceutical products',
        },
        {
            value: GeneralOverviewType.SCHEDULE_C_RADIOPHARMACEUTICAL,
            label: 'Schedule C Radiopharmaceutical',
            description: 'Radiopharmaceutical products',
        },
        {
            value: GeneralOverviewType.SCHEDULE_D_BIOLOGIC_VACCINE,
            label: 'Schedule D Biologic/Vaccine',
            description: 'Biological products and vaccines',
        },
        {
            value: GeneralOverviewType.DISINFECTANT_DRUG,
            label: 'Disinfectant Drug',
            description: 'Disinfectant and antiseptic products',
        },
        {
            value: GeneralOverviewType.SPECIAL_ACCESS_PROGRAM,
            label: 'Special Access Program',
            description: 'Special access programme products',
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
        { value: GeneralOverviewType.NARCOTICS, label: 'Narcotics', description: 'Narcotic drugs and preparations' },
        {
            value: GeneralOverviewType.CONTROLLED_DRUG,
            label: 'Controlled Drug',
            description: 'Controlled substances',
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
        { label: 'Importing (Q&C Licence)', value: ServicesProvidedType.IMPORTING_QC_LICENCE },
        { label: 'Importing (Customer Licence)', value: ServicesProvidedType.IMPORTING_CUSTOMER_LICENCE },
        { label: 'QA Support', value: ServicesProvidedType.QA_SUPPORT },
        { label: 'Canadian Quality Unit', value: ServicesProvidedType.CANADIAN_QUALITY_UNIT },
    ];

    mahHolderOptions = [
        { label: 'Yes', value: true },
        { label: 'No', value: false },
    ];

    productStorageTypes = [
        { value: StorageType.DIRECT_SHIP, label: 'Direct Ship', description: 'Products shipped directly to customers' },
        {
            value: StorageType.THIRD_PARTY_WAREHOUSE,
            label: 'Third Party Warehouse',
            description: 'Storage at external facility',
        },
        { value: StorageType.OWN_WAREHOUSE, label: 'Own Warehouse', description: 'Storage at company-owned facility' },
    ];

    documentControlOptions = [
        { label: 'Yes', value: DocumentControlType.YES },
        { label: 'Hard Copy', value: DocumentControlType.HARD_COPY },
        { label: 'eCopy', value: DocumentControlType.ECOPY },
        { label: 'No', value: DocumentControlType.NO },
        { label: 'N/A', value: DocumentControlType.NA },
    ];

    constructor(fb: FormBuilder) {
        super(fb);
    }

    createForm(): FormGroup {
        const formControls: any = {
            id: [''],
            documentNumber: ['', [Validators.required, Validators.maxLength(50)]],
            clientName: ['', [Validators.required, Validators.maxLength(255)]],
            clientAddress: ['', [Validators.maxLength(500)]],
            clientWebsite: ['', [Validators.maxLength(255)]],
            mahHolder: [null],
            asOfDate: ['', [Validators.required]],
            servicesProvidedByQc: ['', [Validators.required]],
            generalOverviewNotes: [''],
            clientQualityManualReferenceNumber: ['', [Validators.maxLength(50)]],
            documentControlType: [''],
            documentControlContact: [''],
            sopTrainingProvided: [false],
            sopTrainingDeliveryElectronically: [false],
            sopTrainingDeliveryOnsite: [false],
            sopTrainingArrangedBy: ['', [Validators.maxLength(255)]],
            gmpTrainingProvided: [false],
            gmpTrainingDeliveryElectronically: [false],
            gmpTrainingDeliveryOnsite: [false],
            gmpTrainingArrangedBy: ['', [Validators.maxLength(255)]],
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
                    value: GeneralOverviewType.VETERINARY_DRUG,
                    label: 'Veterinary Drug',
                    description: 'Veterinary pharmaceutical products',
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

        this.generalOverviewTypes.forEach((type) => {
            formControls[`generalOverview_${type.value}`] = [false];
        });

        this.licensableActivityTypes.forEach((type) => {
            formControls[`licensableActivity_${type.value}`] = [false];
        });

        if (!this.productStorageTypes) {
            this.productStorageTypes = [
                {
                    value: StorageType.DIRECT_SHIP,
                    label: 'Direct Ship',
                    description: 'Products shipped directly to customers',
                },
                {
                    value: StorageType.THIRD_PARTY_WAREHOUSE,
                    label: 'Third Party Warehouse',
                    description: 'Storage at external facility',
                },
                {
                    value: StorageType.OWN_WAREHOUSE,
                    label: 'Own Warehouse',
                    description: 'Storage at company-owned facility',
                },
            ];
        }

        this.productStorageTypes.forEach((type) => {
            formControls[`productStorage_${type.value}`] = [false];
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

        this.setupDocumentControlContactListener();
        this.setupDocumentNumberValidation();
        this.updateFormControlsState();
    }

    protected override initializeFormData(): void {
        if (this.initialData) {
            const currentDocumentControlType = this.form.get('documentControlType')?.value;
            if (this.initialData.documentControlType === undefined && currentDocumentControlType) {
                const dataToApply = { ...this.initialData };
                delete dataToApply.documentControlType;
                this.form.patchValue(dataToApply);
            } else {
                this.form.patchValue(this.initialData);
            }
        }
    }

    private updateFormControlsState(): void {
        if (this.isReadOnly) {
            this.form.disable();
        } else {
            this.form.enable();
        }
    }

    private setupDocumentControlContactListener(): void {
        this.form
            .get('documentControlContact')
            ?.valueChanges.pipe(takeUntil(this.destroy$))
            .subscribe((selectedContactId: string) => { });

        this.form
            .get('documentControlType')
            ?.valueChanges.pipe(takeUntil(this.destroy$))
            .subscribe((documentControlType: string) => { });
    }

    private setupDocumentNumberValidation(): void {
        const documentNumberControl = this.form.get('documentNumber');

        documentNumberControl?.valueChanges
            .pipe(takeUntil(this.destroy$), debounceTime(500), distinctUntilChanged())
            .subscribe((documentNumber: string) => {
                if (documentNumber && documentNumber.trim().length >= 2) {
                    this.validateDocumentNumber();
                }
            });
    }

    override getFormData(): any {
        const formValue = super.getFormData();

        return {
            ...formValue,
            documentControlToClient: formValue.documentControlType || null,
            documentControlToClientContactId: formValue.documentControlContact || null,
            documentControlType: undefined,
        };
    }

    protected override setupFormSubscriptions(): void {
        this.form.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((value) => {
            const transformedValue = this.getFormData();
            this.formChange.emit(transformedValue);
        });

        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe((status) => {
            this.validationChange.emit(status === 'VALID');
        });
    }

    shouldShowDocumentControlContact(): boolean {
        const documentControlValue = this.form.get('documentControlType')?.value;
        return (
            documentControlValue &&
            documentControlValue !== DocumentControlType.NO &&
            documentControlValue !== DocumentControlType.NA
        );
    }

    get initialDocumentControlContact(): any {
        const currentHash = this.getFormControlValueHash();
        if (currentHash !== this.lastFormControlValueHash) {
            this.refreshCachedDocumentControlContact();
            this.lastFormControlValueHash = currentHash;
        }
        return this.cachedInitialDocumentControlContact;
    }

    private refreshCachedDocumentControlContact(): void {
        this.cachedInitialDocumentControlContact = this.buildInitialDocumentControlContact();
    }

    private getFormControlValueHash(): string {
        const contactId = this.form.get('documentControlContact')?.value;
        return JSON.stringify({
            contactId: contactId,
            hasInitialData: !!this.initialData,
        });
    }

    private buildInitialDocumentControlContact(): any {
        if (this.initialData && this.form.get('documentControlContact')?.value) {
            return {
                id: this.form.get('documentControlContact')?.value,
            };
        }
        return null;
    }

    onDocumentControlContactSelected(contact: any): void {
        if (contact && contact.id) {
            this.form.patchValue({
                documentControlContact: contact.id,
            });
        }

        const transformedData = this.getFormData();

        this.formChange.emit(transformedData);
        this.validationChange.emit(this.isValid);
    }

    onDocumentControlContactCleared(): void {
        this.form.patchValue({
            documentControlContact: '',
        });
        this.formChange.emit(this.getFormData());
        this.validationChange.emit(this.isValid);
    }

    onDocumentControlContactValidationChange(isValid: boolean): void {
        this.validationChange.emit(this.form.valid);
    }

    getDocumentNumberErrorMessage(): string | null {
        const control = this.form.get('documentNumber');
        if (!control || (!control.errors && control.valid)) {
            return null;
        }

        if (control.hasError('documentNumberExists')) {
            return 'Document number already exists.';
        }

        const fieldError = this.getFieldError('documentNumber');
        if (fieldError) {
            return fieldError;
        }

        return null;
    }

    validateDocumentNumber(): void {
        const documentNumberControl = this.form.get('documentNumber');
        if (!documentNumberControl || this.isReadOnly) {
            return;
        }

        const documentNumber = documentNumberControl.value?.trim();

        if (!documentNumber || documentNumber.length < 2) {
            const currentErrors = documentNumberControl.errors || {};
            delete currentErrors.documentNumberExists;
            documentNumberControl.setErrors(Object.keys(currentErrors).length > 0 ? currentErrors : null);
            return;
        }

        const isEditMode = this.initialData && this.initialData.id;

        if (isEditMode && this.initialData.documentNumber === documentNumber) {
            const currentErrors = documentNumberControl.errors || {};
            delete currentErrors.documentNumberExists;
            documentNumberControl.setErrors(Object.keys(currentErrors).length > 0 ? currentErrors : null);
            return;
        }

        this.documentNumberCheckInProgress = true;

        this.clientRecordsService
            .checkDocumentNumberExists(documentNumber)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (exists) => {
                    this.documentNumberCheckInProgress = false;

                    if (exists) {
                        const currentErrors = documentNumberControl.errors || {};
                        currentErrors.documentNumberExists = true;
                        documentNumberControl.setErrors(currentErrors);
                    } else {
                        const currentErrors = documentNumberControl.errors || {};
                        delete currentErrors.documentNumberExists;
                        documentNumberControl.setErrors(Object.keys(currentErrors).length > 0 ? currentErrors : null);
                    }
                },
                error: (error) => {
                    this.documentNumberCheckInProgress = false;
                },
            });
    }
}

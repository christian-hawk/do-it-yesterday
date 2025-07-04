import { Component, OnInit, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { CalendarModule } from 'primeng/calendar';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { ContactResponseDto, CreateContactRequestDto, CreateEntityContactRequestDto } from '@qc/shared';
import { EntityType } from '@qc/shared/enums';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';
import {
    ActivityType,
    GeneralOverviewType,
    ServicesProvidedType,
    StorageType,
    DocumentControlType,
} from '@qc/shared/enums';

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
    ],
    template: `
        <div class="space-y-6">
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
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
                                [class.ng-invalid]="hasFieldError('clientName')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('clientName')" class="error-message">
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
                                        [class.ng-invalid]="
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
                                    [class.ng-invalid]="hasFieldError('servicesProvidedByQc')"
                                    [disabled]="isReadOnly"
                                >
                                </p-select>
                                <div *ngIf="getFieldError('servicesProvidedByQc')" class="error-message">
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
                                    [class.ng-invalid]="hasFieldError('asOfDate')"
                                    [readonlyInput]="isReadOnly"
                                >
                                </p-calendar>
                                <div *ngIf="getFieldError('asOfDate')" class="error-message">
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

                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-semibold mb-1">Product Storage Configuration</h4>
                            <p class="opacity-50 mb-6 font-light text-sm">
                                Select all storage types that apply to this client
                            </p>

                            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                <div *ngFor="let storageType of productStorageTypes" class="flex items-start space-x-3">
                                    <p-checkbox
                                        [formControlName]="'productStorage_' + storageType.value"
                                        [binary]="true"
                                        [inputId]="'productStorage_' + storageType.value"
                                        [disabled]="isReadOnly"
                                    />
                                    <div class="flex-1">
                                        <label
                                            [for]="'productStorage_' + storageType.value"
                                            class="block  font-medium text-gray-700 cursor-pointer"
                                        >
                                            {{ storageType.label }}
                                        </label>
                                        <p class="text-xs opacity-50 mt-1" *ngIf="storageType.description">
                                            {{ storageType.description }}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-bold mb-1">Licensable Activities</h4>
                            <p class="opacity-50 mb-6 font-light text-sm">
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
                                            class="block font-medium text-gray-700 cursor-pointer"
                                        >
                                            {{ activityType.label }}
                                        </label>
                                        <p class="text-xs opacity-50 mt-1" *ngIf="activityType.description">
                                            {{ activityType.description }}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-semibold mb-1">General Overview</h4>
                            <p class="opacity-50 mb-6 font-light text-sm">
                                Select all product types that apply to this client
                            </p>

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
                                            class="block font-medium text-gray-700 cursor-pointer"
                                        >
                                            {{ overviewType.label }}
                                        </label>
                                        <p class="text-xs opacity-50 mt-1" *ngIf="overviewType.description">
                                            {{ overviewType.description }}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-semibold mb-3">Client Quality Manual</h4>

                            <div class="form-field">
                                <label class="block text-sm mb-1" for="documentControlToClient">
                                    Document Control to send to Client?
                                </label>
                                <p-select
                                    id="documentControlToClient"
                                    formControlName="documentControlToClient"
                                    [options]="documentControlOptions"
                                    placeholder="Select option"
                                    class="w-full"
                                    [disabled]="isReadOnly"
                                >
                                </p-select>
                            </div>

                            <div *ngIf="shouldShowDocumentControlContact()" class="mt-4">
                                <div *ngIf="!isCreatingNewContact">
                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div class="form-field">
                                            <label class="block text-sm mb-1" for="documentControlContact">
                                                Document Control Contact
                                            </label>
                                            <p-autoComplete
                                                id="documentControlContact"
                                                [(ngModel)]="selectedContactObject"
                                                [ngModelOptions]="{ standalone: true }"
                                                [suggestions]="availableContacts"
                                                field="fullName"
                                                placeholder="Select or search for contact..."
                                                (completeMethod)="searchContacts($event)"
                                                (onSelect)="onContactSelected($event)"
                                                [dropdown]="true"
                                                styleClass="w-full"
                                                inputStyleClass="w-full"
                                                [minLength]="0"
                                                [disabled]="isReadOnly"
                                                appendTo="body"
                                            >
                                                <ng-template let-contact pTemplate="item">
                                                    <div class="flex flex-col p-2">
                                                        <span class="font-medium">{{ contact.fullName }}</span>
                                                        <span class="text-sm text-gray-500">{{ contact.email }}</span>
                                                    </div>
                                                </ng-template>
                                            </p-autoComplete>
                                        </div>

                                        <div class="flex items-end">
                                            <p-button
                                                label="+ Add New Contact"
                                                severity="secondary"
                                                variant="outlined"
                                                [disabled]="isReadOnly"
                                                (click)="startCreatingNewContact()"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div *ngIf="isCreatingNewContact" class="space-y-4">
                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div class="form-field">
                                            <label class="block text-sm mb-1" for="newContactName"> Full Name * </label>
                                            <input
                                                pInputText
                                                id="newContactName"
                                                formControlName="newContactName"
                                                placeholder="e.g., John Doe"
                                                class="w-full"
                                                [readonly]="isReadOnly"
                                            />
                                        </div>

                                        <div class="form-field">
                                            <label class="block text-sm mb-1" for="newContactEmail"> Email * </label>
                                            <input
                                                pInputText
                                                id="newContactEmail"
                                                formControlName="newContactEmail"
                                                placeholder="e.g., john.doe@company.com"
                                                class="w-full"
                                                [readonly]="isReadOnly"
                                            />
                                        </div>
                                    </div>

                                    <div class="flex gap-2">
                                        <p-button
                                            label="Save Contact"
                                            [disabled]="isReadOnly"
                                            (click)="saveNewContact()"
                                        />
                                        <p-button
                                            label="Cancel"
                                            severity="secondary"
                                            variant="outlined"
                                            [disabled]="isReadOnly"
                                            (click)="cancelCreatingNewContact()"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="border-t border-t-gray-200 pt-8 mt-10">
                            <h4 class="text-lg font-semibold mb-1">Client/3PL SOP Training</h4>
                            <p class="opacity-50 mb-6 font-light text-sm">
                                Specify how training is delivered and who arranges it
                            </p>

                            <div class="space-y-6">
                                <div>
                                    <div class="flex gap-6">
                                        <div class="flex items-center space-x-3">
                                            <p-checkbox
                                                formControlName="sopTrainingDeliveryElectronically"
                                                [binary]="true"
                                                inputId="sopTrainingDeliveryElectronically"
                                                [disabled]="isReadOnly"
                                            />
                                            <label
                                                for="sopTrainingDeliveryElectronically"
                                                class="block font-medium text-gray-700 cursor-pointer"
                                            >
                                                Electronically
                                            </label>
                                        </div>
                                        <div class="flex items-center space-x-3">
                                            <p-checkbox
                                                formControlName="sopTrainingDeliveryOnsite"
                                                [binary]="true"
                                                inputId="sopTrainingDeliveryOnsite"
                                                [disabled]="isReadOnly"
                                            />
                                            <label
                                                for="sopTrainingDeliveryOnsite"
                                                class="block font-medium text-gray-700 cursor-pointer"
                                            >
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
    styles: [`
        .error-message {
            color: #f43f5e;
            font-size: 0.75rem;
            margin-top: 0.25rem;
        }
    `]
})
export class BasicInformationFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.BASIC_INFORMATION;

    private clientRecordsService = inject(ClientRecordsService);

    isCreatingNewContact = false;
    availableContacts: ContactResponseDto[] = [];
    selectedContactObject: ContactResponseDto | null = null;
    documentNumberCheckInProgress = false;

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
            asOfDate: ['', [Validators.required]],
            servicesProvidedByQc: ['', [Validators.required]],
            generalOverviewNotes: [''],
            documentControlToClient: [''],
            documentControlContact: [''],
            sopTrainingDeliveryElectronically: [false],
            sopTrainingDeliveryOnsite: [false],
            sopTrainingArrangedBy: ['', [Validators.maxLength(255)]],
            newContactName: ['', [Validators.maxLength(255)]],
            newContactEmail: ['', [Validators.email, Validators.maxLength(255)]],
            newContactPosition: ['', [Validators.maxLength(255)]],
            newContactPhone: ['', [Validators.maxLength(50)]],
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

        // Add product storage checkboxes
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

        if (this.shouldShowDocumentControlContact() && this.initialData?.id) {
            this.loadSelectedDocumentControlContact();
        }
    }

    private getFormErrors(): any {
        const formErrors: any = {};

        Object.keys(this.form.controls).forEach((key) => {
            const control = this.form.get(key);
            if (control && !control.valid) {
                formErrors[key] = control.errors;
            }
        });

        return formErrors;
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
            .subscribe((selectedContactId: string) => {
                console.log('Document control contact changed to:', selectedContactId);
                if (selectedContactId && this.initialData?.id) {
                    this.handleDocumentControlContactChange(selectedContactId);
                }
            });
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

    private handleDocumentControlContactChange(contactId: string): void {
        console.log('handleDocumentControlContactChange called with:', contactId);
        if (!this.initialData?.id) {
            return;
        }

        this.clientRecordsService
            .getEntityContacts(this.initialData.id, 'CLIENT_RECORD')
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (entityContacts) => {
                    const existingDocumentControlContact = entityContacts.find(
                        (ec) => ec.context === 'DOCUMENT_CONTROL',
                    );

                    if (existingDocumentControlContact) {
                        if (existingDocumentControlContact.contactId !== contactId) {
                            this.updateDocumentControlEntityContact(existingDocumentControlContact.id, contactId);
                        }
                    } else {
                        this.createDocumentControlEntityContact(this.initialData!.id, contactId);
                    }
                },
                error: (error) => {
                    console.error('Failed to check existing entity contacts:', error);
                },
            });
    }

    private updateDocumentControlEntityContact(entityContactId: string, newContactId: string): void {
        const updateData = {
            contactId: newContactId,
        };

        this.clientRecordsService
            .updateEntityContact(entityContactId, updateData)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    console.log('Document control entity contact updated successfully');
                },
                error: (error) => {
                    console.error('Failed to update entity contact:', error);
                },
            });
    }

    shouldShowDocumentControlContact(): boolean {
        const documentControlValue = this.form.get('documentControlToClient')?.value;
        return (
            documentControlValue &&
            documentControlValue !== DocumentControlType.NO &&
            documentControlValue !== DocumentControlType.NA
        );
    }

    startCreatingNewContact(): void {
        if (this.isReadOnly) {
            return;
        }

        this.isCreatingNewContact = true;
        this.form.patchValue({
            newContactName: '',
            newContactEmail: '',
            newContactPosition: '',
            newContactPhone: '',
        });

        // Add required validators when creating new contact
        this.form.get('newContactName')?.setValidators([Validators.required, Validators.maxLength(255)]);
        this.form
            .get('newContactEmail')
            ?.setValidators([Validators.required, Validators.email, Validators.maxLength(255)]);
        this.form.get('newContactName')?.updateValueAndValidity();
        this.form.get('newContactEmail')?.updateValueAndValidity();
    }

    cancelCreatingNewContact(): void {
        this.isCreatingNewContact = false;
        this.form.patchValue({
            newContactName: '',
            newContactEmail: '',
            newContactPosition: '',
            newContactPhone: '',
        });

        // Remove required validators when cancelling contact creation
        this.form.get('newContactName')?.setValidators([Validators.maxLength(255)]);
        this.form.get('newContactEmail')?.setValidators([Validators.email, Validators.maxLength(255)]);
        this.form.get('newContactName')?.updateValueAndValidity();
        this.form.get('newContactEmail')?.updateValueAndValidity();
    }

    saveNewContact(): void {
        if (this.isReadOnly) {
            return;
        }

        const newContactData: CreateContactRequestDto = {
            fullName: this.form.get('newContactName')?.value,
            email: this.form.get('newContactEmail')?.value,
            positionTitle: this.form.get('newContactPosition')?.value,
            phone: this.form.get('newContactPhone')?.value,
        };

        if (!newContactData.fullName || !newContactData.email) {
            return;
        }

        this.clientRecordsService
            .createContact(newContactData)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (newContact) => {
                    console.log('New contact created:', newContact);

                    // Reload contacts and then select the new one
                    this.reloadContactsAndSelect(newContact.id);

                    this.cancelCreatingNewContact();

                    if (this.initialData?.id) {
                        this.createDocumentControlEntityContact(this.initialData.id, newContact.id);
                    }
                },
                error: (error) => {
                    console.error('Failed to create contact:', error);
                },
            });
    }

    private createDocumentControlEntityContact(clientRecordId: string, contactId: string): void {
        const entityContactData: CreateEntityContactRequestDto = {
            entityId: clientRecordId,
            entityType: EntityType.CLIENT_RECORD,
            contactId: contactId,
            context: 'DOCUMENT_CONTROL',
            roleDescription: 'Document Control Contact',
        };

        this.clientRecordsService
            .createEntityContact(entityContactData)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    console.log('Document control entity contact created successfully');
                },
                error: (error) => {
                    console.error('Failed to create entity contact:', error);
                },
            });
    }

    loadInitialContacts(): void {
        if (this.availableContacts.length > 0) {
            return;
        }

        this.clientRecordsService
            .searchContacts('', 20)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (contacts) => {
                    console.log('Initial contacts loaded:', contacts);
                    this.availableContacts = contacts;
                },
                error: (error) => {
                    console.error('Failed to load initial contacts:', error);
                    this.availableContacts = [];
                },
            });
    }

    searchContacts(event: any): void {
        const query = event.query;

        if (!query || query.length === 0) {
            this.loadInitialContacts();
            return;
        }

        this.clientRecordsService
            .searchContacts(query, 15)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (contacts) => {
                    console.log('Search results:', contacts);
                    this.availableContacts = contacts;
                },
                error: (error) => {
                    console.error('Failed to search contacts:', error);
                    this.availableContacts = [];
                },
            });
    }

    onContactSelected(event: any): void {
        const contact = event.value || event;
        console.log('Contact selected:', contact);

        if (contact?.id) {
            this.selectedContactObject = contact;
            this.form.patchValue({
                documentControlContact: contact.id,
            });

            if (this.initialData?.id) {
                this.handleDocumentControlContactChange(contact.id);
            }
        }
    }

    private reloadContactsAndSelect(contactId: string): void {
        this.clientRecordsService
            .getContact(contactId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (contact) => {
                    console.log('Loaded contact for selection:', contact);
                    this.availableContacts = [contact, ...this.availableContacts.filter((c) => c.id !== contact.id)];

                    requestAnimationFrame(() => {
                        this.selectedContactObject = contact;
                        this.form.patchValue({
                            documentControlContact: contact.id,
                        });
                        console.log('Set document control contact to:', contact);
                    });
                },
                error: (error) => {
                    console.error('Failed to load contact:', error);
                },
            });
    }

    private loadSelectedDocumentControlContact(): void {
        if (!this.initialData?.id) {
            return;
        }

        this.clientRecordsService
            .getDocumentControlContacts(this.initialData.id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (documentControlContacts) => {
                    if (documentControlContacts.length > 0) {
                        const contact = documentControlContacts[0];
                        this.availableContacts = [contact];
                        this.selectedContactObject = contact;
                        this.form.patchValue({
                            documentControlContact: contact.id,
                        });
                    }
                },
                error: (error) => {
                    console.error('Failed to load document control contacts:', error);
                },
            });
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

        // Skip validation if we're in edit mode and checking the same document number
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
                    console.error('Error checking document number:', error);
                },
            });
    }
}

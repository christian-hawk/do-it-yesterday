import {
    Component,
    OnInit,
    OnDestroy,
    OnChanges,
    SimpleChanges,
    Input,
    Output,
    EventEmitter,
    signal,
    inject,
    computed,
    ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { DropdownModule } from 'primeng/dropdown';
import { TextareaModule } from 'primeng/textarea';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { CheckboxModule } from 'primeng/checkbox';
import { CalendarModule } from 'primeng/calendar';
import { Subject, takeUntil } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { ProductResponseDto, CreateProductRequestDto, ProductOrganizationRoleResponseDto } from '@qc/shared/dto';
import { ProductService, ApprovedCarrierConfig } from '@/app/core/services/product.service';
import { ProductTestingRequirementsResponseDto } from '@/app/core/services/product-testing-requirements.service';
import { ProductSampleRequirementsResponseDto } from '@/app/core/services/product-sample-requirements.service';
import { ProductPreservativesResponseDto } from '@/app/core/services/product-preservatives.service';
import { ProductProcessValidationsResponseDto } from '@/app/core/services/product-process-validations.service';
import { ProductOrganizationRolesComponent } from '../sections/product-organization-roles.component';
import { ProductTestingRequirementsComponent } from '../sections/product-testing-requirements.component';
import { ProductSampleRequirementsComponent } from '../sections/product-sample-requirements.component';
import { ProductPreservativesComponent } from '../sections/product-preservatives.component';
import { ProductProcessValidationsComponent } from '../sections/product-process-validations.component';
import { ProductApprovedCarriersComponent } from '../sections/product-approved-carriers.component';
import { ProductSpecificationsComponent } from '../sections/product-specifications.component';
import { ProductPackagingComponentsComponent } from '../sections/product-packaging-components.component';
import { ProductBatchRecordsComponent } from '../sections/product-batch-records.component';
import { FormFieldError, FormValidationDetails } from '@/app/features/clients/components/cir-forms/core/form-section.interface';
import { ProductDeviationsComponent } from '../sections/product-deviations.component';
import { ProductChangeControlFormsComponent } from '../sections/product-change-control-forms.component';
import { ProductFormService } from '../shared/services/product-form.service';
import { ProductValidationService } from '../shared/services/product-validation.service';
import { LocalProductOrganizationRole, ProductFormData } from '../shared/interfaces';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { ProductSpecification } from '@/app/core/services/product-specifications.service';
import { ProductPackagingComponent } from '@/app/core/services/product-packaging-components.service';
import { BatchRecordsResponseDto } from '@/app/core/services/batch-records.service';
import { DeviationsResponseDto } from '@/app/core/services/deviations.service';
import { ChangeControlFormsResponseDto } from '@/app/core/services/change-control-forms.service';

@Component({
    selector: 'qc-product-detail-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        InputNumberModule,
        DropdownModule,
        TextareaModule,
        ButtonModule,
        MessageModule,
        CheckboxModule,
        CalendarModule,
        ProductOrganizationRolesComponent,
        ProductTestingRequirementsComponent,
        ProductSampleRequirementsComponent,
        ProductPreservativesComponent,
        ProductProcessValidationsComponent,
        ProductApprovedCarriersComponent,
        ProductSpecificationsComponent,
        ProductPackagingComponentsComponent,
        ProductBatchRecordsComponent,
        ProductDeviationsComponent,
        ProductChangeControlFormsComponent,
    ],
    providers: [ProductFormService, ProductValidationService],
    template: `
        <form [formGroup]="form" class="space-y-6">
            <div *ngIf="serverError()" class="mb-4">
                <p-message severity="error" [text]="serverError()" [closable]="true" (onClose)="clearServerError()" />
            </div>

            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6 border-b border-gray-200">
                    <h3 class="text-2xl font-semibold">Basic Information</h3>
                    <p class="opacity-40">Enter the details about the product</p>
                </div>
                <div class="p-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block mb-2">Product Name *</label>
                            <input
                                pInputText
                                formControlName="productName"
                                placeholder="Enter product name"
                                class="w-full"
                                [class.ng-invalid]="
                                    validationService.hasFieldErrorByName(form, 'productName') ||
                                    hasServerFieldError('productName')
                                "
                            />
                            <div
                                *ngIf="validationService.hasFieldErrorByName(form, 'productName')"
                                class="text-rose-500 text-sm mt-1"
                            >
                                {{ validationService.getFieldErrorByName(form, 'productName') }}
                            </div>
                            <div *ngIf="hasServerFieldError('productName')" class="text-rose-500 text-sm mt-1">
                                {{ getServerFieldError('productName') }}
                            </div>
                        </div>

                        <div>
                            <label class="block mb-2">Alternate Name</label>
                            <input
                                pInputText
                                formControlName="alternateName"
                                placeholder="Research code or alternate name"
                                class="w-full"
                                [class.border-rose-500]="hasServerFieldError('alternateName')"
                            />
                            <div *ngIf="hasServerFieldError('alternateName')" class="text-rose-500 text-sm mt-1">
                                {{ getServerFieldError('alternateName') }}
                            </div>
                        </div>

                        <div>
                            <label class="block mb-2">Product Item Code</label>
                            <input
                                pInputText
                                formControlName="productItemCode"
                                placeholder="Product Item Code"
                                class="w-full"
                            />
                        </div>

                        <div>
                            <label class="block mb-2">Client</label>
                            <p-dropdown
                                formControlName="clientInformationRecordId"
                                [options]="clientOptions()"
                                optionLabel="label"
                                optionValue="value"
                                [showClear]="true"
                                class="w-full"
                            />
                        </div>

                        <div>
                            <label class="block mb-2">MRA Status</label>
                            <input pInputText formControlName="mraStatus" placeholder="MRA status" class="w-full" />
                        </div>

                        <div>
                            <label class="block mb-2">PICS Status</label>
                            <input pInputText formControlName="picsStatus" placeholder="PICS status" class="w-full" />
                        </div>

                        <div class="md:col-span-2">
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div class="flex items-center gap-2">
                                    <p-checkbox formControlName="qcGvpResponsibleForPv" [binary]="true" />
                                    <label>QC GVP Responsible for PV</label>
                                </div>
                                <div class="flex items-center gap-2">
                                    <p-checkbox
                                        formControlName="qcRegulatoryResponsibleForProductLifecycle"
                                        [binary]="true"
                                    />
                                    <label>QC Regulatory Responsible for Product Lifecycle</label>
                                </div>
                            </div>
                        </div>

                        <div class="md:col-span-2">
                            <label class="block mb-2">UIC Description</label>
                            <textarea
                                pInputTextarea
                                formControlName="uicDescription"
                                placeholder="UIC description"
                                rows="2"
                                class="w-full"
                            ></textarea>
                        </div>

                        <div>
                            <label class="block mb-2">UIC Expiry</label>
                            <p-calendar
                                formControlName="uicExpiry"
                                dateFormat="yy-mm-dd"
                                [showIcon]="true"
                                styleClass="w-full"
                            />
                        </div>
                        <ng-container *ngIf="!basicMode">
                            <div>
                                <label class="block mb-2">Client Product Number</label>
                                <input
                                    pInputText
                                    formControlName="clientProductNumber"
                                    placeholder="Internal product number"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">DIN</label>
                                <input
                                    pInputText
                                    formControlName="din"
                                    placeholder="Drug Identification Number"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">NPN</label>
                                <input
                                    pInputText
                                    formControlName="npn"
                                    placeholder="Natural Product Number"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">UPC/GTIN</label>
                                <input
                                    pInputText
                                    formControlName="upcGtin"
                                    placeholder="Universal Product Code"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">Size</label>
                                <p-inputNumber
                                    formControlName="size"
                                    placeholder="Product size"
                                    [showButtons]="false"
                                    [min]="0"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">Size Unit</label>
                                <p-dropdown
                                    formControlName="sizeUnit"
                                    [options]="formService.sizeUnitOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    [showClear]="true"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">Dosage Form</label>
                                <p-dropdown
                                    formControlName="dosageForm"
                                    [options]="formService.dosageFormOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    [showClear]="true"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">Schedule</label>
                                <p-dropdown
                                    formControlName="schedule"
                                    [options]="formService.scheduleOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    [showClear]="true"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">Shelf Life (Months)</label>
                                <p-inputNumber
                                    formControlName="shelfLifeMonths"
                                    placeholder="Shelf life in months"
                                    [showButtons]="false"
                                    [min]="0"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">Discontinuation Status</label>
                                <p-dropdown
                                    formControlName="discontinuationStatus"
                                    [options]="formService.discontinuationStatusOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    [showClear]="true"
                                    class="w-full"
                                />
                            </div>

                            <div class="md:col-span-2">
                                <label class="block mb-2">Active Ingredients</label>
                                <textarea
                                    pInputTextarea
                                    formControlName="activeIngredients"
                                    placeholder="List of active ingredients"
                                    rows="2"
                                    class="w-full"
                                ></textarea>
                            </div>

                            <div class="md:col-span-2">
                                <label class="block mb-2">Storage Conditions</label>
                                <textarea
                                    pInputTextarea
                                    formControlName="labelledStorageConditions"
                                    placeholder="Storage conditions as per label"
                                    rows="2"
                                    class="w-full"
                                ></textarea>
                            </div>
                        </ng-container>

                        <div class="md:col-span-2">
                            <label class="block mb-2">Approval/Launch Notes</label>
                            <textarea
                                pInputTextarea
                                formControlName="approvalLaunchNotes"
                                placeholder="Health Canada approval and launch information"
                                rows="2"
                                class="w-full"
                            ></textarea>
                        </div>

                        <div class="md:col-span-2">
                            <label class="block mb-2">Discontinuation Notes</label>
                            <textarea
                                pInputTextarea
                                formControlName="discontinuationNotes"
                                placeholder="Discontinuation details (if applicable)"
                                rows="2"
                                class="w-full"
                            ></textarea>
                        </div>

                        <div class="md:col-span-2">
                            <label class="block mb-2">General Comments</label>
                            <textarea
                                pInputTextarea
                                formControlName="generalComments"
                                placeholder="General comments"
                                rows="2"
                                class="w-full"
                            ></textarea>
                        </div>
                    </div>
                </div>
            </div>

            <div *ngIf="basicMode" class="flex justify-end gap-2 mt-6">
                <p-button severity="secondary" variant="outlined" (click)="onCancel()" label="Cancel" size="small" />
                <p-button
                    severity="primary"
                    (click)="onSave()"
                    [label]="isCreateMode ? 'Create Product' : 'Save Changes'"
                    size="small"
                    [disabled]="!form.valid || isSaving()"
                    [loading]="isSaving()"
                />
            </div>

            <ng-container *ngIf="!basicMode && !isCreateMode">
                <div class="space-y-6">
                    <div>
                        <qc-product-organization-roles
                            [productId]="productId"
                            [isCreateMode]="isCreateMode"
                            [deferSave]="deferSave"
                            [localRoles]="formData().localOrganizationRoles"
                            [serverRoles]="formData().serverOrganizationRoles"
                            [loading]="loading"
                            (localRoleAdded)="onLocalRoleAdded($event)"
                            (localRoleUpdated)="onLocalRoleUpdated($event)"
                            (localRoleRemoved)="onLocalRoleRemoved($event)"
                            (serverRoleAdded)="onServerRoleAdded($event)"
                            (serverRoleUpdated)="onServerRoleUpdated($event)"
                            (serverRoleRemoved)="onServerRoleRemoved($event)"
                        />
                    </div>
                    <div>
                        <qc-product-testing-requirements
                            [productId]="productId"
                            [isCreateMode]="isCreateMode"
                            [deferSave]="deferSave"
                            [localRequirements]="formData().localTestingRequirements"
                            [serverRequirements]="formData().serverTestingRequirements"
                            [loading]="loading"
                            (localRequirementAdded)="onLocalRequirementAdded($event)"
                            (localRequirementRemoved)="onLocalRequirementRemoved($event)"
                            (serverRequirementAdded)="onServerRequirementAdded($event)"
                            (serverRequirementUpdated)="onServerRequirementUpdated($event)"
                            (serverRequirementRemoved)="onServerRequirementRemoved($event)"
                        />
                    </div>
                    <div>
                        <qc-product-sample-requirements
                            [productId]="productId"
                            [isCreateMode]="isCreateMode"
                            [deferSave]="deferSave"
                            [localRequirements]="formData().localSampleRequirements"
                            [serverRequirements]="formData().serverSampleRequirements"
                            [loading]="loading"
                            (localRequirementAdded)="onLocalSampleRequirementAdded($event)"
                            (localRequirementRemoved)="onLocalSampleRequirementRemoved($event)"
                            (serverRequirementAdded)="onServerSampleRequirementAdded($event)"
                            (serverRequirementUpdated)="onServerSampleRequirementUpdated($event)"
                            (serverRequirementRemoved)="onServerSampleRequirementRemoved($event)"
                        />
                    </div>
                    <div>
                        <qc-product-preservatives
                            [productId]="productId"
                            [isCreateMode]="isCreateMode"
                            [deferSave]="deferSave"
                            [localPreservatives]="formData().localPreservatives"
                            [serverPreservatives]="formData().serverPreservatives"
                            [loading]="loading"
                            (localPreservativeAdded)="onLocalPreservativeAdded($event)"
                            (localPreservativeRemoved)="onLocalPreservativeRemoved($event)"
                            (serverPreservativeAdded)="onServerPreservativeAdded($event)"
                            (serverPreservativeUpdated)="onServerPreservativeUpdated($event)"
                            (serverPreservativeRemoved)="onServerPreservativeRemoved($event)"
                        />
                    </div>
                    <div>
                        <qc-product-process-validations
                            [productId]="productId"
                            [isCreateMode]="isCreateMode"
                            [deferSave]="deferSave"
                            [localValidations]="formData().localProcessValidations"
                            [serverValidations]="formData().serverProcessValidations"
                            [loading]="loading"
                            (localValidationAdded)="onLocalProcessValidationAdded($event)"
                            (localValidationRemoved)="onLocalProcessValidationRemoved($event)"
                            (serverValidationAdded)="onServerProcessValidationAdded($event)"
                            (serverValidationUpdated)="onServerProcessValidationUpdated($event)"
                            (serverValidationRemoved)="onServerProcessValidationRemoved($event)"
                        />
                    </div>
                    <div>
                        <qc-product-approved-carriers
                            [productId]="productId"
                            [clientRecordId]="clientRecordId"
                            [isCreateMode]="isCreateMode"
                            [deferSave]="deferSave"
                            [localCarriers]="formData().localApprovedCarriers"
                            [serverCarriers]="formData().serverApprovedCarriers"
                            [loading]="loading"
                            (localCarrierAdded)="onLocalApprovedCarrierAdded($event)"
                            (localCarrierRemoved)="onLocalApprovedCarrierRemoved($event)"
                            (serverCarrierAdded)="onServerApprovedCarrierAdded($event)"
                            (serverCarrierUpdated)="onServerApprovedCarrierUpdated($event)"
                            (serverCarrierRemoved)="onServerApprovedCarrierRemoved($event)"
                        />
                    </div>
                    <div>
                       
                        <qc-product-specifications
                            [productId]="productId!"
                            [readonly]="false"
                            [isCreateMode]="isCreateMode"
                            [deferSave]="deferSave"
                            [localSpecifications]="formData().localSpecifications"
                            [serverSpecifications]="formData().serverSpecifications"
                            (localSpecificationAdded)="onLocalSpecificationAdded($event)"
                            (localSpecificationUpdated)="onLocalSpecificationUpdated($event)"
                            (localSpecificationRemoved)="onLocalSpecificationRemoved($event)"
                            (serverSpecificationAdded)="onServerSpecificationAdded($event)"
                            (serverSpecificationUpdated)="onServerSpecificationUpdated($event)"
                            (serverSpecificationRemoved)="onServerSpecificationRemoved($event)"
                        />
                    </div>
                    <div>
                        
                        <qc-product-packaging-components
                            [productId]="productId!"
                            [readonly]="false"
                            [deferSave]="deferSave"
                            [localComponents]="formData().localPackagingComponents"
                            [serverComponents]="formData().serverPackagingComponents"
                            (localComponentAdded)="onLocalPackagingComponentAdded($event)"
                            (localComponentUpdated)="onLocalPackagingComponentUpdated($event)"
                            (localComponentRemoved)="onLocalPackagingComponentRemoved($event)"
                            (serverComponentAdded)="onServerPackagingComponentAdded($event)"
                            (serverComponentUpdated)="onServerPackagingComponentUpdated($event)"
                            (serverComponentRemoved)="onServerPackagingComponentRemoved($event)"
                        />
                    </div>
                    <div>
                       
                        <qc-product-batch-records
                            [productId]="productId!"
                            [readonly]="false"
                            [deferSave]="deferSave"
                            [localBatchRecords]="formData().localBatchRecords"
                            [serverBatchRecords]="formData().serverBatchRecords"
                            (localBatchRecordAdded)="onLocalBatchRecordAdded($event)"
                            (localBatchRecordUpdated)="onLocalBatchRecordUpdated($event)"
                            (localBatchRecordRemoved)="onLocalBatchRecordRemoved($event)"
                            (serverBatchRecordAdded)="onServerBatchRecordAdded($event)"
                            (serverBatchRecordUpdated)="onServerBatchRecordUpdated($event)"
                            (serverBatchRecordRemoved)="onServerBatchRecordRemoved($event)"
                        />
                    </div>
                    <div>
                        <qc-product-deviations
                            [productId]="productId!"
                            [readonly]="false"
                            [deferSave]="deferSave"
                            [localDeviations]="formData().localDeviations"
                            [serverDeviations]="formData().serverDeviations"
                            (localDeviationAdded)="onLocalDeviationAdded($event)"
                            (localDeviationUpdated)="onLocalDeviationUpdated($event)"
                            (localDeviationRemoved)="onLocalDeviationRemoved($event)"
                            (serverDeviationAdded)="onServerDeviationAdded($event)"
                            (serverDeviationUpdated)="onServerDeviationUpdated($event)"
                            (serverDeviationRemoved)="onServerDeviationRemoved($event)"
                        />
                    </div>
                    <div>
                        <qc-product-change-control-forms
                            [productId]="productId!"
                            [readonly]="false"
                            [deferSave]="deferSave"
                            [localChangeControlForms]="formData().localChangeControlForms"
                            [serverChangeControlForms]="formData().serverChangeControlForms"
                            (localChangeControlFormAdded)="onLocalChangeControlFormAdded($event)"
                            (localChangeControlFormUpdated)="onLocalChangeControlFormUpdated($event)"
                            (localChangeControlFormRemoved)="onLocalChangeControlFormRemoved($event)"
                            (serverChangeControlFormAdded)="onServerChangeControlFormAdded($event)"
                            (serverChangeControlFormUpdated)="onServerChangeControlFormUpdated($event)"
                            (serverChangeControlFormRemoved)="onServerChangeControlFormRemoved($event)"
                        />
                    </div>
                </div>
            </ng-container>
        </form>
    `,
})
export class ProductDetailFormComponent implements OnInit, OnDestroy, OnChanges {
    @Input() initialProduct: ProductResponseDto | null = null;
    @Input() isCreateMode: boolean = false;
    @Input() basicMode: boolean = false;
    @Input() loading: boolean = false;
    @Input() clientRecordId: string | null = null;
    @Input() deferSave: boolean = false;
    @Output() formSubmit = new EventEmitter<CreateProductRequestDto>();
    @Output() validationChange = new EventEmitter<boolean>();
    @Output() validationDetailsChange = new EventEmitter<FormValidationDetails>();
    @Output() productUpdated = new EventEmitter<ProductResponseDto>();
    @Output() productCreated = new EventEmitter<ProductResponseDto>();
    @Output() cancelled = new EventEmitter<void>();

    protected formService = inject(ProductFormService);
    protected validationService = inject(ProductValidationService);
    private productService = inject(ProductService);
    private clientRecordsService = inject(ClientRecordsService);
    private destroy$ = new Subject<void>();
    private cdr = inject(ChangeDetectorRef);

    clientOptions = signal<Array<{ label: string; value: string }>>([]);

    form!: FormGroup;
    formData = signal<ProductFormData>(this.formService.initializeFormData());
    saving = signal(false);
    serverError = signal<string | undefined>(undefined);
    serverFieldErrors = signal<Record<string, string>>({});

    get productId(): string | null {
        return this.initialProduct?.id || null;
    }

    private loadClientOptions(): void {
        this.clientRecordsService
            .getAllClientRecords()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (clients) => {
                    const options = (clients || [])
                        .filter((c) => !!c?.id)
                        .map((c) => ({ label: c.clientName || c.documentNumber || c.id, value: c.id }));
                    this.clientOptions.set(options);
                    this.cdr.detectChanges();
                },
                error: () => {
                    this.clientOptions.set([]);
                },
            });
    }

    ngOnInit() {
        this.initializeForm();
        this.loadClientOptions()

        if (this.initialProduct) {
            this.form.patchValue(this.initialProduct);
            this.form.updateValueAndValidity({ emitEvent: false });
            this.validationChange.emit(this.form.valid);

            if (!this.isCreateMode && this.initialProduct.id) {
                this.loadProductData();
            }
        }
        if (!this.initialProduct) {
            this.form.updateValueAndValidity({ emitEvent: false });
            this.validationChange.emit(this.form.valid);
        }

        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.validationChange.emit(this.form.valid);
            this.emitValidationDetails();
        });

        const validateAllHandler = () => {
            this.markAsTouched();
            this.emitValidationDetails();
        };
        document.addEventListener('validateAllForms', validateAllHandler as EventListener);
        this.destroy$.subscribe(() => {
            document.removeEventListener('validateAllForms', validateAllHandler as EventListener);
        });

        this.form.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((currentValue) => {
            const currentErrors = this.serverFieldErrors();
            const updatedErrors = { ...currentErrors };

            // Only clear server errors for fields that have actually changed
            Object.keys(currentErrors).forEach((fieldName) => {
                const control = this.form.get(fieldName);
                if (control && control.dirty) {
                    delete updatedErrors[fieldName];
                }
            });

            if (Object.keys(updatedErrors).length !== Object.keys(currentErrors).length) {
                this.serverFieldErrors.set(updatedErrors);
            }
        });
    }

    ngOnChanges(changes: SimpleChanges) {
        if (changes['initialProduct'] && this.initialProduct) {
            this.form.patchValue(this.initialProduct);

            this.form.updateValueAndValidity({ emitEvent: false });
            this.validationChange.emit(this.form.valid);

            if (!this.isCreateMode && this.initialProduct.id) {
                this.loadProductData();
            }
        }
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private initializeForm() {
        this.form = this.formService.createFullProductForm();
    }

    private loadProductData() {
        if (!this.initialProduct?.id) return;

        this.formService
            .loadProductData(this.initialProduct.id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (data) => {
                    this.formData.update((current) => ({
                        ...current,
                        serverOrganizationRoles: data.organizationRoles,
                        serverTestingRequirements: data.testingRequirements,
                        serverSampleRequirements: data.sampleRequirements,
                        serverSpecifications: data.specifications,
                        serverPackagingComponents: data.packagingComponents,
                        serverBatchRecords: data.batchRecords,
                        serverDeviations: data.deviations,
                        serverChangeControlForms: data.changeControlForms,
                        serverPreservatives: data.preservatives,
                        serverProcessValidations: data.processValidations,
                        serverApprovedCarriers: data.approvedCarriers,
                    }));

                    if (this.deferSave) {
                        this.formData.update((current) => ({
                            ...current,
                            localOrganizationRoles: [...data.organizationRoles],
                            localTestingRequirements: [...data.testingRequirements],
                            localSampleRequirements: [...data.sampleRequirements],
                            localSpecifications: [...data.specifications],
                            localPackagingComponents: [...data.packagingComponents],
                            localBatchRecords: [...data.batchRecords],
                            localDeviations: [...data.deviations],
                            localChangeControlForms: [...data.changeControlForms],
                            localPreservatives: [...data.preservatives],
                            localProcessValidations: [...data.processValidations],
                            localApprovedCarriers: [...data.approvedCarriers],
                        }));
                    }
                },
                error: (error: HttpErrorResponse) => {
                    this.handleServerError(error);
                },
            });
    }

    onLocalChangeControlFormAdded(ccf: ChangeControlFormsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            localChangeControlForms: [...current.localChangeControlForms, ccf],
        }));
    }

    onLocalChangeControlFormUpdated(updatedCcf: ChangeControlFormsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            localChangeControlForms: current.localChangeControlForms.map((c) => (c.id === updatedCcf.id ? updatedCcf : c)),
        }));
    }

    onLocalChangeControlFormRemoved(ccfId: string): void {
        this.formData.update((current) => ({
            ...current,
            localChangeControlForms: current.localChangeControlForms.filter((c) => c.id !== ccfId),
        }));
    }

    onServerChangeControlFormAdded(ccf: ChangeControlFormsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverChangeControlForms: [...current.serverChangeControlForms, ccf],
        }));
        this.cdr.detectChanges();
    }

    onServerChangeControlFormUpdated(updatedCcf: ChangeControlFormsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverChangeControlForms: current.serverChangeControlForms.map((c) => (c.id === updatedCcf.id ? updatedCcf : c)),
        }));
        this.cdr.detectChanges();
    }

    onServerChangeControlFormRemoved(ccfId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverChangeControlForms: current.serverChangeControlForms.filter((c) => c.id !== ccfId),
        }));
    }

    onLocalDeviationAdded(deviation: DeviationsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            localDeviations: [...current.localDeviations, deviation],
        }));
    }

    onLocalDeviationUpdated(updatedDeviation: DeviationsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            localDeviations: current.localDeviations.map((d) => (d.id === updatedDeviation.id ? updatedDeviation : d)),
        }));
    }

    onLocalDeviationRemoved(deviationId: string): void {
        this.formData.update((current) => ({
            ...current,
            localDeviations: current.localDeviations.filter((d) => d.id !== deviationId),
        }));
    }

    onServerDeviationAdded(deviation: DeviationsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverDeviations: [...current.serverDeviations, deviation],
        }));
        this.cdr.detectChanges();
    }

    onServerDeviationUpdated(updatedDeviation: DeviationsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverDeviations: current.serverDeviations.map((d) => (d.id === updatedDeviation.id ? updatedDeviation : d)),
        }));
        this.cdr.detectChanges();
    }

    onServerDeviationRemoved(deviationId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverDeviations: current.serverDeviations.filter((d) => d.id !== deviationId),
        }));
    }

    onLocalBatchRecordAdded(record: BatchRecordsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            localBatchRecords: [...current.localBatchRecords, record],
        }));
    }

    onLocalBatchRecordUpdated(updatedRecord: BatchRecordsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            localBatchRecords: current.localBatchRecords.map((r) => (r.id === updatedRecord.id ? updatedRecord : r)),
        }));
    }

    onLocalBatchRecordRemoved(recordId: string): void {
        this.formData.update((current) => ({
            ...current,
            localBatchRecords: current.localBatchRecords.filter((r) => r.id !== recordId),
        }));
    }

    onServerBatchRecordAdded(record: BatchRecordsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverBatchRecords: [...current.serverBatchRecords, record],
        }));
        this.cdr.detectChanges();
    }

    onServerBatchRecordUpdated(updatedRecord: BatchRecordsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverBatchRecords: current.serverBatchRecords.map((r) => (r.id === updatedRecord.id ? updatedRecord : r)),
        }));
        this.cdr.detectChanges();
    }

    onServerBatchRecordRemoved(recordId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverBatchRecords: current.serverBatchRecords.filter((r) => r.id !== recordId),
        }));
    }

    onLocalPackagingComponentAdded(component: ProductPackagingComponent): void {
        this.formData.update((current) => ({
            ...current,
            localPackagingComponents: [...current.localPackagingComponents, component],
        }));
    }

    onLocalPackagingComponentUpdated(updatedComponent: ProductPackagingComponent): void {
        this.formData.update((current) => ({
            ...current,
            localPackagingComponents: current.localPackagingComponents.map((c) =>
                c.id === updatedComponent.id ? updatedComponent : c,
            ),
        }));
    }

    onLocalPackagingComponentRemoved(componentId: string): void {
        this.formData.update((current) => ({
            ...current,
            localPackagingComponents: current.localPackagingComponents.filter((c) => c.id !== componentId),
        }));
    }

    onServerPackagingComponentAdded(component: ProductPackagingComponent): void {
        this.formData.update((current) => ({
            ...current,
            serverPackagingComponents: [...current.serverPackagingComponents, component],
        }));
        this.cdr.detectChanges();
    }

    onServerPackagingComponentUpdated(updatedComponent: ProductPackagingComponent): void {
        this.formData.update((current) => ({
            ...current,
            serverPackagingComponents: current.serverPackagingComponents.map((c) =>
                c.id === updatedComponent.id ? updatedComponent : c,
            ),
        }));
        this.cdr.detectChanges();
    }

    onServerPackagingComponentRemoved(componentId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverPackagingComponents: current.serverPackagingComponents.filter((c) => c.id !== componentId),
        }));
    }

    onLocalRoleAdded(role: LocalProductOrganizationRole): void {
        this.formData.update((current) => ({
            ...current,
            localOrganizationRoles: [...current.localOrganizationRoles, role],
        }));
    }

    onLocalRoleRemoved(roleId: string): void {
        this.formData.update((current) => ({
            ...current,
            localOrganizationRoles: current.localOrganizationRoles.filter((r) => r.id !== roleId),
        }));
    }

    onLocalRoleUpdated(updatedRole: LocalProductOrganizationRole): void {
        this.formData.update((current) => {
            let updatedRoles = current.localOrganizationRoles.map((role) =>
                role.id === updatedRole.id ? updatedRole : role
            );

            // If the updated role is now primary, unset primary for others of the same type
            if (updatedRole.isPrimaryForRole && updatedRole.roleType) {
                updatedRoles = updatedRoles.map((role) => {
                    if (
                        role.id !== updatedRole.id &&
                        role.roleType === updatedRole.roleType &&
                        role.isPrimaryForRole
                    ) {
                        return { ...role, isPrimaryForRole: false };
                    }
                    return role;
                });
            }

            return {
                ...current,
                localOrganizationRoles: updatedRoles,
            };
        });
    }

    onServerRoleAdded(role: LocalProductOrganizationRole): void {
        this.formData.update((current) => {
            const updated = {
                ...current,
                serverOrganizationRoles: [...current.serverOrganizationRoles, role],
            };
            return updated;
        });
        this.cdr.detectChanges();
    }

    onServerRoleUpdated(updatedRole: LocalProductOrganizationRole): void {
        this.formData.update((current) => {
            let updatedRoles = current.serverOrganizationRoles.map((role) =>
                role.id === updatedRole.id ? updatedRole : role,
            );

            // If the updated role is now primary, unset primary for others of the same type
            if (updatedRole.isPrimaryForRole && updatedRole.roleType) {
                updatedRoles = updatedRoles.map((role) => {
                    if (
                        role.id !== updatedRole.id &&
                        role.roleType === updatedRole.roleType &&
                        role.isPrimaryForRole
                    ) {
                        return { ...role, isPrimaryForRole: false };
                    }
                    return role;
                });
            }
            const updated = {
                ...current,
                serverOrganizationRoles: updatedRoles,
            };

            return updated;
        });
        this.cdr.detectChanges();
    }

    onServerRoleRemoved(roleId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverOrganizationRoles: current.serverOrganizationRoles.filter((r) => r.id !== roleId),
        }));
    }

    onLocalRequirementAdded(requirement: ProductTestingRequirementsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            localTestingRequirements: [...current.localTestingRequirements, requirement],
        }));
    }

    onLocalRequirementRemoved(requirementId: string): void {
        this.formData.update((current) => ({
            ...current,
            localTestingRequirements: current.localTestingRequirements.filter((r) => r.id !== requirementId),
        }));
    }

    onServerRequirementAdded(requirement: ProductTestingRequirementsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverTestingRequirements: [...current.serverTestingRequirements, requirement],
        }));
        this.cdr.detectChanges();
    }

    onServerRequirementUpdated(updatedRequirement: ProductTestingRequirementsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverTestingRequirements: current.serverTestingRequirements.map((r) =>
                r.id === updatedRequirement.id ? updatedRequirement : r,
            ),
        }));
        this.cdr.detectChanges();
    }

    onServerRequirementRemoved(requirementId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverTestingRequirements: current.serverTestingRequirements.filter((r) => r.id !== requirementId),
        }));
    }

    // Sample Requirements handlers
    onLocalSampleRequirementAdded(requirement: ProductSampleRequirementsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            localSampleRequirements: [...current.localSampleRequirements, requirement],
        }));
    }

    onLocalSampleRequirementRemoved(requirementId: string): void {
        this.formData.update((current) => ({
            ...current,
            localSampleRequirements: current.localSampleRequirements.filter((r) => r.id !== requirementId),
        }));
    }

    onServerSampleRequirementAdded(requirement: ProductSampleRequirementsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverSampleRequirements: [...current.serverSampleRequirements, requirement],
        }));
        this.cdr.detectChanges();
    }

    onServerSampleRequirementUpdated(updatedRequirement: ProductSampleRequirementsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverSampleRequirements: current.serverSampleRequirements.map((r) =>
                r.id === updatedRequirement.id ? updatedRequirement : r,
            ),
        }));
        this.cdr.detectChanges();
    }

    onServerSampleRequirementRemoved(requirementId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverSampleRequirements: current.serverSampleRequirements.filter((r) => r.id !== requirementId),
        }));
    }

    // Specifications handlers
    onLocalSpecificationAdded(spec: ProductSpecification): void {
        this.formData.update((current) => ({
            ...current,
            localSpecifications: [...current.localSpecifications, spec],
        }));
    }

    onLocalSpecificationUpdated(updatedSpec: ProductSpecification): void {
        this.formData.update((current) => ({
            ...current,
            localSpecifications: current.localSpecifications.map((s) => (s.id === updatedSpec.id ? updatedSpec : s)),
        }));
    }

    onLocalSpecificationRemoved(specId: string): void {
        this.formData.update((current) => ({
            ...current,
            localSpecifications: current.localSpecifications.filter((s) => s.id !== specId),
        }));
    }

    onServerSpecificationAdded(spec: ProductSpecification): void {
        this.formData.update((current) => ({
            ...current,
            serverSpecifications: [...current.serverSpecifications, spec],
        }));
        this.cdr.detectChanges();
    }
    onServerSpecificationRemoved(specId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverSpecifications: current.serverSpecifications.filter((s) => s.id !== specId),
        }));
    }

    // Preservatives handlers
    onLocalPreservativeAdded(preservative: ProductPreservativesResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            localPreservatives: [...current.localPreservatives, preservative],
        }));
    }

    onLocalPreservativeRemoved(preservativeId: string): void {
        this.formData.update((current) => ({
            ...current,
            localPreservatives: current.localPreservatives.filter((p) => p.id !== preservativeId),
        }));
    }

    onServerPreservativeAdded(preservative: ProductPreservativesResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverPreservatives: [...current.serverPreservatives, preservative],
        }));
        this.cdr.detectChanges();
    }

    onServerSpecificationUpdated(updatedSpec: ProductSpecification): void {
        this.formData.update((current) => ({
            ...current,
            serverSpecifications: current.serverSpecifications.map((s) => (s.id === updatedSpec.id ? updatedSpec : s)),
        }));
        this.cdr.detectChanges();
    }

    onServerPreservativeUpdated(updatedPreservative: ProductPreservativesResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverPreservatives: current.serverPreservatives.map((p) =>
                p.id === updatedPreservative.id ? updatedPreservative : p,
            ),
        }));
        this.cdr.detectChanges();
    }

    onServerPreservativeRemoved(preservativeId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverPreservatives: current.serverPreservatives.filter((p) => p.id !== preservativeId),
        }));
    }

    // Process Validations handlers
    onLocalProcessValidationAdded(item: ProductProcessValidationsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            localProcessValidations: [...current.localProcessValidations, item],
        }));
    }

    onLocalProcessValidationRemoved(id: string): void {
        this.formData.update((current) => ({
            ...current,
            localProcessValidations: current.localProcessValidations.filter((x) => x.id !== id),
        }));
    }

    onServerProcessValidationAdded(item: ProductProcessValidationsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverProcessValidations: [...current.serverProcessValidations, item],
        }));
        this.cdr.detectChanges();
    }

    onServerProcessValidationUpdated(updated: ProductProcessValidationsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverProcessValidations: current.serverProcessValidations.map((x) => (x.id === updated.id ? updated : x)),
        }));
        this.cdr.detectChanges();
    }

    onServerProcessValidationRemoved(id: string): void {
        this.formData.update((current) => ({
            ...current,
            serverProcessValidations: current.serverProcessValidations.filter((x) => x.id !== id),
        }));
    }

    onServerApprovedCarrierAdded(item: ApprovedCarrierConfig): void {
        this.formData.update((current) => ({
            ...current,
            serverApprovedCarriers: [...current.serverApprovedCarriers, item],
        }));
        this.cdr.detectChanges();
    }

    onServerApprovedCarrierUpdated(updated: ApprovedCarrierConfig): void {
        console.log(updated);
        console.log(this.formData());
        this.formData.update((current) => ({
            ...current,
            serverApprovedCarriers: current.serverApprovedCarriers.map((x) => (x.id === updated.id ? updated : x)),
        }));
        this.cdr.detectChanges();
    }

    onServerApprovedCarrierRemoved(id: string): void {
        this.formData.update((current) => ({
            ...current,
            serverApprovedCarriers: current.serverApprovedCarriers.filter((x) => x.id !== id),
        }));
    }

    onLocalApprovedCarrierAdded(item: ApprovedCarrierConfig): void {
        this.formData.update((current) => ({
            ...current,
            localApprovedCarriers: [...current.localApprovedCarriers, item],
        }));
        this.cdr.detectChanges();
    }

    onLocalApprovedCarrierRemoved(id: string): void {
        this.formData.update((current) => ({
            ...current,
            localApprovedCarriers: current.localApprovedCarriers.filter((x) => x.id !== id),
        }));
    }

    getFormValue(): CreateProductRequestDto {
        return this.form.value;
    }

    getFormData(): ProductFormData {
        return this.formData();
    }

    isValid(): boolean {
        return this.form.valid;
    }

    markAsTouched(): void {
        this.validationService.markAllFieldsAsTouched(this.form);
    }

    private emitValidationDetails(): void {
        const details: FormValidationDetails = {
            isValid: this.form.valid,
            errors: [...this.collectControlErrors(this.form), ...this.collectServerFieldErrors()],
        };

        // De-dupe by field+message
        const seen = new Set<string>();
        details.errors = details.errors.filter((e) => {
            const key = `${e.field}::${e.message}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });

        this.validationDetailsChange.emit(details);
    }

    private collectControlErrors(control: AbstractControl, path: string = ''): FormFieldError[] {
        if (control instanceof FormGroup) {
            const results: FormFieldError[] = [];
            for (const key of Object.keys(control.controls)) {
                const child = control.controls[key];
                const childPath = path ? `${path}.${key}` : key;
                results.push(...this.collectControlErrors(child, childPath));
            }
            return results;
        }

        if (control instanceof FormArray) {
            return control.controls.flatMap((child, index) => {
                const childPath = path ? `${path}[${index}]` : `[${index}]`;
                return this.collectControlErrors(child, childPath);
            });
        }

        if (control instanceof FormControl) {
            if (!control.touched || !control.errors) return [];
            const message = this.validationService.getFieldError(control) || 'This field has an error';
            return [{ field: path, message }];
        }

        return [];
    }

    private collectServerFieldErrors(): FormFieldError[] {
        const errors = this.serverFieldErrors();
        return Object.entries(errors)
            .filter(([, msg]) => typeof msg === 'string' && msg.trim().length > 0)
            .map(([field, message]) => ({ field, message }));
    }

    onSave(): void {
        this.clearAllServerErrors();

        if (this.form.valid) {
            if (this.basicMode) {
                const formData = this.form.value as CreateProductRequestDto;
                if (this.deferSave) {
                    if (this.isCreateMode) {
                        this.productCreated.emit(formData as any);
                    } else {
                        const productWithId = {
                            ...formData,
                            id: this.initialProduct?.id
                        };
                        this.productUpdated.emit(productWithId as any);
                    }
                    return;
                }

                this.saving.set(true);

                if (this.isCreateMode) {
                    this.productService
                        .createProduct(formData)
                        .pipe(takeUntil(this.destroy$))
                        .subscribe({
                            next: (product) => {
                                this.saving.set(false);
                                this.productCreated.emit(product);
                            },
                            error: (error: HttpErrorResponse) => {
                                this.saving.set(false);
                                this.handleServerError(error);
                            },
                        });
                } else {
                    const productId = this.initialProduct?.id;
                    if (productId) {
                        this.productService
                            .updateProduct(productId, formData)
                            .pipe(takeUntil(this.destroy$))
                            .subscribe({
                                next: (product) => {
                                    this.saving.set(false);
                                    this.productUpdated.emit(product);
                                },
                                error: (error: HttpErrorResponse) => {
                                    this.saving.set(false);
                                    this.handleServerError(error);
                                },
                            });
                    }
                }
            } else {
                this.formSubmit.emit(this.form.value);
            }
        }
    }

    onCancel(): void {
        this.cancelled.emit();
    }

    isSaving(): boolean {
        return this.saving();
    }

    setServerTestingRequirements(requirements: ProductTestingRequirementsResponseDto[]): void {
        this.formData.update((current) => ({
            ...current,
            serverTestingRequirements: requirements,
        }));
    }

    setServerOrganizationRoles(roles: ProductOrganizationRoleResponseDto[]): void {
        this.formData.update((current) => ({
            ...current,
            serverOrganizationRoles: roles,
        }));
    }

    handleServerError(error: HttpErrorResponse): void {
        this.clearAllServerErrors();

        if (error.status === 409) {
            this.serverFieldErrors.update((errors) => ({
                ...errors,
                productName:
                    'A product with this name already exists. Please choose a different name to create a new product.',
            }));
        } else if (error.status === 400 && error.error?.validationErrors) {
            const validationErrors = error.error.validationErrors;
            const fieldErrors: Record<string, string> = {};

            for (const [field, messages] of Object.entries(validationErrors)) {
                if (Array.isArray(messages) && messages.length > 0) {
                    fieldErrors[field] = messages[0];
                }
            }

            this.serverFieldErrors.set(fieldErrors);
        } else {
            const message = error.error?.message || 'An unexpected error occurred.';
            this.serverError.set(message);
        }
    }

    clearServerError(): void {
        this.serverError.set(undefined);
    }

    clearAllServerErrors(): void {
        this.serverError.set(undefined);
        this.serverFieldErrors.set({});
    }

    hasServerFieldError(fieldName: string): boolean {
        return !!this.serverFieldErrors()[fieldName];
    }

    getServerFieldError(fieldName: string): string {
        return this.serverFieldErrors()[fieldName] || '';
    }
}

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
                        <qc-product-specifications [productId]="productId!" [readonly]="false" />
                    </div>
                    <div>
                        <qc-product-packaging-components [productId]="productId!" [readonly]="false" />
                    </div>
                    <div>
                        <qc-product-batch-records [productId]="productId!" [readonly]="false" />
                    </div>
                    <div>
                        <qc-product-deviations [productId]="productId!" [readonly]="false" />
                    </div>
                    <div>
                        <qc-product-change-control-forms [productId]="productId!" [readonly]="false" />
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

        this.loadClientOptions();

        if (this.initialProduct) {
            this.form.patchValue(this.initialProduct);

            if (!this.isCreateMode && this.initialProduct.id) {
                this.loadProductData();
            }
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
                        serverPreservatives: data.preservatives,
                        serverProcessValidations: data.processValidations,
                        serverApprovedCarriers: data.approvedCarriers,
                    }));
                },
                error: (error: HttpErrorResponse) => {
                    this.handleServerError(error);
                },
            });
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
        this.formData.update((current) => ({
            ...current,
            localOrganizationRoles: current.localOrganizationRoles.map((role) =>
                role.id === updatedRole.id ? updatedRole : role,
            ),
        }));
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
            const updated = {
                ...current,
                serverOrganizationRoles: current.serverOrganizationRoles.map((role) =>
                    role.id === updatedRole.id ? updatedRole : role,
                ),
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
                this.saving.set(true);
                const formData = this.form.value as CreateProductRequestDto;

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

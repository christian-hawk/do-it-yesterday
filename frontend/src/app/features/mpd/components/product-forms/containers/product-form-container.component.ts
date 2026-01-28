import {
    Component,
    OnInit,
    OnDestroy,
    Input,
    Output,
    EventEmitter,
    inject,
    signal,
    computed,
    ViewChild,
    SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil, firstValueFrom } from 'rxjs';
import { ProductResponseDto, CreateProductRequestDto } from '@qc/shared/dto';
import { ProductSelectorComponent } from '../selectors/product-selector.component';
import { ProductDetailFormComponent } from '../forms/product-detail-form.component';
import { ProductFormService } from '../shared/services/product-form.service';
import { ProductFormMode, ProductCurrentMode, ProductFormInputs, ProductFormOutputs, ProductFormData } from '../shared/interfaces';
import { FormValidationDetails } from '@/app/features/clients/components/cir-forms/core/form-section.interface';

@Component({
    selector: 'qc-product-form',
    standalone: true,
    imports: [CommonModule, ProductSelectorComponent, ProductDetailFormComponent],
    providers: [ProductFormService],
    template: `
        <qc-product-selector
            *ngIf="mode === ProductFormMode.SELECTOR"
            [label]="label"
            [required]="required"
            [disabled]="disabled"
            [showCreateButton]="showCreateButton"
            [initialProduct]="initialProduct"
            [deferSave]="deferSave"
            (productSelected)="onProductSelected($event)"
            (productCleared)="onProductCleared()"
            (productCreatedWithData)="onProductCreatedWithData($event)"
            (validationChange)="onValidationChange($event)"
            (validationDetailsChange)="onValidationDetailsChange($any($event))"
        />
        <div *ngIf="mode === ProductFormMode.BASIC_FORM" class="space-y-6">
            <div *ngIf="currentMode() === 'search'">
                <qc-product-selector
                    [label]="label"
                    [required]="required"
                    [disabled]="disabled"
                    [showCreateButton]="showCreateButton"
                    [initialProduct]="null"
                    [deferSave]="deferSave"
                    (productSelected)="onProductSelectedBasic($event)"
                    (productCleared)="onProductCleared()"
                    (productCreatedWithData)="onProductCreatedWithData($event)"
                    (validationChange)="onValidationChange($event)"
                    (validationDetailsChange)="onValidationDetailsChange($any($event))"
                />
            </div>
            <div *ngIf="currentMode() === 'display'">
                <div class="flex justify-between items-center">
                    <h3 class="text-lg font-semibold">{{ selectedProduct()?.productName }}</h3>
                    <button
                        type="button"
                        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                        (click)="switchToEditMode()"
                    >
                        Edit Product
                    </button>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div *ngIf="selectedProduct()?.alternateName">
                        <label class="block text-sm mb-1">Alternate Name</label>
                        <div>{{ selectedProduct()?.alternateName }}</div>
                    </div>
                    <div *ngIf="selectedProduct()?.productItemCode">
                        <label class="block text-sm mb-1">Product Item Code</label>
                        <div>{{ selectedProduct()?.productItemCode }}</div>
                    </div>
                    <div *ngIf="selectedProduct()?.mraStatus">
                        <label class="block text-sm mb-1">MRA Status</label>
                        <div>{{ selectedProduct()?.mraStatus }}</div>
                    </div>
                    <div *ngIf="selectedProduct()?.picsStatus">
                        <label class="block text-sm mb-1">PICS Status</label>
                        <div>{{ selectedProduct()?.picsStatus }}</div>
                    </div>

                    <div *ngIf="selectedProduct()?.uicDescription" class="md:col-span-2">
                        <label class="block text-sm mb-1">UIC Description</label>
                        <div>{{ selectedProduct()?.uicDescription }}</div>
                    </div>
                    <div *ngIf="selectedProduct()?.uicExpiry">
                        <label class="block text-sm mb-1">UIC Expiry</label>
                        <div>{{ selectedProduct()?.uicExpiry | date: 'mediumDate' }}</div>
                    </div>

                    <div *ngIf="selectedProduct()?.qcGvpResponsibleForPv !== undefined && selectedProduct()?.qcGvpResponsibleForPv !== null">
                        <label class="block text-sm mb-1">QC GVP Responsible for PV</label>
                        <div>{{ selectedProduct()?.qcGvpResponsibleForPv ? 'Yes' : 'No' }}</div>
                    </div>
                    <div
                        *ngIf="
                            selectedProduct()?.qcRegulatoryResponsibleForProductLifecycle !== undefined &&
                            selectedProduct()?.qcRegulatoryResponsibleForProductLifecycle !== null
                        "
                    >
                        <label class="block text-sm mb-1">QC Regulatory Responsible for Product Lifecycle</label>
                        <div>{{ selectedProduct()?.qcRegulatoryResponsibleForProductLifecycle ? 'Yes' : 'No' }}</div>
                    </div>
                    <div *ngIf="selectedProduct()?.approvalLaunchNotes" class="md:col-span-2">
                        <label class="block text-sm mb-1">Approval/Launch Notes</label>
                        <div>{{ selectedProduct()?.approvalLaunchNotes }}</div>
                    </div>
                    <div *ngIf="selectedProduct()?.discontinuationNotes" class="md:col-span-2">
                        <label class="block text-sm mb-1">Discontinuation Notes</label>
                        <div>{{ selectedProduct()?.discontinuationNotes }}</div>
                    </div>
                    <div *ngIf="selectedProduct()?.generalComments" class="md:col-span-2">
                        <label class="block text-sm mb-1">General Comments</label>
                        <div>{{ selectedProduct()?.generalComments }}</div>
                    </div>
                </div>

                <div *ngIf="selectedProduct()?.id && clientRecordId" class="mt-6">
                    <button
                        type="button"
                        class="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                        (click)="viewFullDetails()"
                    >
                        View Full Details
                    </button>
                </div>
            </div>
            <div *ngIf="currentMode() === 'create' || currentMode() === 'edit'">
                <div class="flex justify-between items-center mb-4">
                    <h3 class="text-lg font-semibold">{{ currentMode() === 'create' ? 'Create Product' : 'Edit Product' }}</h3>
                    <button
                        type="button"
                        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                        (click)="currentMode() === 'create' ? cancelCreate() : cancelEdit()"
                    >
                        Cancel
                    </button>
                </div>

                <qc-product-detail-form
                    #basicForm
                    [initialProduct]="selectedProduct()"
                    [isCreateMode]="currentMode() === 'create'"
                    [basicMode]="true"
                    [deferSave]="deferSave"
                    [clientRecordId]="clientRecordId"
                    (productCreated)="onProductCreatedBasic($event)"
                    (validationChange)="onValidationChange($event)"
                    (validationDetailsChange)="onValidationDetailsChange($any($event))"
                    (productUpdated)="onProductUpdatedBasic($event)"
                    (cancelled)="currentMode() === 'create' ? cancelCreate() : cancelEdit()"
                />
            </div>
        </div>
        <qc-product-detail-form
            *ngIf="mode === ProductFormMode.FULL_FORM"
            #detailForm
            [initialProduct]="initialProduct"
            [isCreateMode]="isCreateMode"
            [basicMode]="false"
            [clientRecordId]="clientRecordId"
            [deferSave]="deferSave"
            [loading]="loading"
            (formSubmit)="onFormSubmit($event)"
            (validationChange)="onValidationChange($event)"
            (validationDetailsChange)="onValidationDetailsChange($any($event))"
        />
    `,
})
export class ProductFormContainerComponent implements OnInit, OnDestroy {
    private formService = inject(ProductFormService);
    private destroy$ = new Subject<void>();

    @Input() mode: ProductFormMode = ProductFormMode.SELECTOR;
    @Input() label: string = 'Product';
    @Input() required: boolean = false;
    @Input() disabled: boolean = false;
    @Input() isCreateMode: boolean = false;
    @Input() initialProduct: ProductResponseDto | null = null;
    @Input() showCreateButton: boolean = true;
    @Input() clientRecordId: string | null = null;
    @Input() loading: boolean = false;
    @Input() deferSave: boolean = false;


    @Output() formSubmit = new EventEmitter<CreateProductRequestDto>();
    @Output() validationChange = new EventEmitter<boolean>();
    @Output() validationDetailsChange = new EventEmitter<FormValidationDetails>();
    @Output() productSelected = new EventEmitter<ProductResponseDto>();
    @Output() productCleared = new EventEmitter<void>();
    @Output() productUpdated = new EventEmitter<ProductResponseDto>();
    @Output() productCreated = new EventEmitter<ProductResponseDto>();
    @ViewChild('basicForm') basicFormComponent?: ProductDetailFormComponent;
    @ViewChild('detailForm') detailFormComponent?: ProductDetailFormComponent;

    selectedProduct = signal<ProductResponseDto | null>(null);

    currentMode = signal<ProductCurrentMode>('search');
    touched = signal<boolean>(false);

    private latestValidationDetails: FormValidationDetails = { isValid: true, errors: [] };

    readonly ProductFormMode = ProductFormMode;

    isValid = computed(() => {
        if (this.mode === ProductFormMode.SELECTOR) {
            return this.required ? !!this.selectedProduct() : true;
        } else if (this.mode === ProductFormMode.BASIC_FORM) {
            if (this.currentMode() === 'search') {
                return this.required ? !!this.selectedProduct() : true;
            } else if (this.currentMode() === 'display') {
                return !!this.selectedProduct();
            }
            return false;
        }
        return false;
    });

    constructor() { }

    ngOnInit() {
        if (this.initialProduct) {
            this.selectedProduct.set(this.initialProduct);
            if (this.mode === ProductFormMode.BASIC_FORM) {
                this.currentMode.set('display');
            }
        } else {
            if (this.mode === ProductFormMode.BASIC_FORM) {
                this.currentMode.set('search');
            }
        }
        this.validationChange.emit(this.isValid());
    }

    ngAfterViewInit(): void {

        setTimeout(() => {
            this.validationChange.emit(this.isValid());
        });
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['initialProduct'] || changes['mode'] || changes['isCreateMode']) {
            // initialProduct typically arrives async in edit mode; re-emit validity once it lands
            setTimeout(() => {
                this.validationChange.emit(this.isValid());
            });
        }
    }
    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    onProductSelected(product: ProductResponseDto): void {
        this.selectedProduct.set(product);
        this.productSelected.emit(product);
        this.latestValidationDetails = { isValid: this.isValid(), errors: [] };
        this.validationChange.emit(this.latestValidationDetails.isValid);
        this.validationDetailsChange.emit(this.latestValidationDetails);
    }

    onProductCleared(): void {
        this.selectedProduct.set(null);
        if (this.mode === ProductFormMode.BASIC_FORM) {
            this.currentMode.set('search');
        }
        this.productCleared.emit();
        this.latestValidationDetails = { isValid: this.isValid(), errors: [] };
        this.validationChange.emit(this.latestValidationDetails.isValid);
        this.validationDetailsChange.emit(this.latestValidationDetails);
    }

    onValidationChange(isValid: boolean): void {
        this.validationChange.emit(isValid);
    }

    onValidationDetailsChange(details: FormValidationDetails): void {
        this.latestValidationDetails = details;
        this.validationChange.emit(details.isValid);
        this.validationDetailsChange.emit(details);
    }

    onProductCreatedWithData(productData: any): void {
        this.productCreated.emit(productData);
        this.selectedProduct.set(productData);
        this.currentMode.set('display');
        this.validationChange.emit(this.isValid());
    }
    onProductSelectedBasic(product: ProductResponseDto): void {
        this.selectedProduct.set(product);
        this.currentMode.set('display');
        this.productSelected.emit(product);
        this.validationChange.emit(this.isValid());
    }

    onProductCreatedBasic(product: ProductResponseDto): void {
        this.selectedProduct.set(product);
        this.currentMode.set('display');
        this.productSelected.emit(product);
        this.validationChange.emit(this.isValid());
    }

    onProductUpdatedBasic(product: ProductResponseDto): void {
        this.selectedProduct.set(product);
        this.currentMode.set('display');
        this.productUpdated.emit(product);
        this.validationChange.emit(this.isValid());
    }

    switchToEditMode(): void {
        this.currentMode.set('edit');
    }

    cancelCreate(): void {
        this.currentMode.set('search');
        this.validationChange.emit(this.isValid());
    }

    cancelEdit(): void {
        this.currentMode.set('display');
        this.validationChange.emit(this.isValid());
    }

    viewFullDetails(): void {
        if (this.selectedProduct()?.id && this.clientRecordId) {
            window.open(`/mpd/products/${this.selectedProduct()?.id}`, '_blank');
        }
    }

    onFormSubmit(formData: CreateProductRequestDto): void {
        this.formSubmit.emit(formData);
    }

    async submitForm(): Promise<boolean> {
        // Return validation state - form submission is handled via formSubmit event
        return this.isValid();
    }

    getFormData(): ProductFormData | null {
        if (this.mode === ProductFormMode.FULL_FORM && this.detailFormComponent) {
            return this.detailFormComponent.getFormData();
        } else if (this.mode === ProductFormMode.BASIC_FORM && this.basicFormComponent) {
            return this.basicFormComponent.getFormData();
        }
        return null;
    }

    reset(): void {
        this.selectedProduct.set(null);
        this.currentMode.set('search');
        // Form components will reset their own state when currentMode changes
        this.validationChange.emit(this.isValid());
    }

    markAsTouched(): void {
        this.touched.set(true);

        if (this.detailFormComponent) {
            this.detailFormComponent.markAsTouched();
        }

        if (this.basicFormComponent) {
            this.basicFormComponent.markAsTouched();
        }

        this.validationChange.emit(this.isValid());
    }

    async saveLocalDataForProduct(productId: string): Promise<any> {
        if (this.mode === ProductFormMode.FULL_FORM && this.detailFormComponent) {
            const formData = this.detailFormComponent.getFormData();
            const saveOperation = this.formService.saveLocalDataForProduct(productId, formData);

            if (saveOperation) {
                return firstValueFrom(saveOperation);
            }
        }

        return null;
    }

    setServerOrganizationRoles(roles: any[]): void {
        if (this.detailFormComponent) {
            this.detailFormComponent.formData.update((current) => ({
                ...current,
                serverOrganizationRoles: roles,
            }));
        }
    }

    setServerTestingRequirements(requirements: any[]): void {
        if (this.detailFormComponent) {
            this.detailFormComponent.formData.update((current) => ({
                ...current,
                serverTestingRequirements: requirements,
            }));
        }
    }
}

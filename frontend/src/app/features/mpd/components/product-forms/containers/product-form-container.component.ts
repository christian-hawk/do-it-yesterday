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
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil, firstValueFrom } from 'rxjs';
import { ProductResponseDto, CreateProductRequestDto } from '@qc/shared/dto';
import { ProductSelectorComponent } from '../selectors/product-selector.component';
import { ProductBasicFormComponent } from '../forms/product-basic-form.component';
import { ProductDetailFormComponent } from '../forms/product-detail-form.component';
import { ProductFormService } from '../shared/services/product-form.service';
import { ProductFormMode, ProductCurrentMode, ProductFormInputs, ProductFormOutputs } from '../shared/interfaces';

@Component({
    selector: 'qc-product-form',
    standalone: true,
    imports: [CommonModule, ProductSelectorComponent, ProductBasicFormComponent, ProductDetailFormComponent],
    providers: [ProductFormService],
    template: `
        <!-- SELECTOR MODE: Product selection with search/create -->
        <qc-product-selector
            *ngIf="mode === ProductFormMode.SELECTOR"
            [label]="label"
            [required]="required"
            [disabled]="disabled"
            [showCreateButton]="showCreateButton"
            [initialProduct]="initialProduct"
            (productSelected)="onProductSelected($event)"
            (productCleared)="onProductCleared()"
            (validationChange)="onValidationChange($event)"
        />

        <!-- BASIC_FORM MODE: CIR style with search/create/display/edit -->
        <div *ngIf="mode === ProductFormMode.BASIC_FORM" class="space-y-6">
            <!-- Search Mode -->
            <div *ngIf="currentMode() === 'search'" class="space-y-6">
                <qc-product-selector
                    [label]="label"
                    [required]="required"
                    [disabled]="disabled"
                    [showCreateButton]="showCreateButton"
                    [initialProduct]="null"
                    (productSelected)="onProductSelectedBasic($event)"
                    (productCleared)="onProductCleared()"
                    (validationChange)="onValidationChange($event)"
                />
            </div>

            <!-- Display Mode -->
            <div *ngIf="currentMode() === 'display'" class="space-y-4">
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
                    <div *ngIf="selectedProduct()?.approvalLaunchNotes" class="md:col-span-2">
                        <label class="block text-sm mb-1">Approval/Launch Notes</label>
                        <div>{{ selectedProduct()?.approvalLaunchNotes }}</div>
                    </div>
                    <div *ngIf="selectedProduct()?.discontinuationNotes" class="md:col-span-2">
                        <label class="block text-sm mb-1">Discontinuation Notes</label>
                        <div>{{ selectedProduct()?.discontinuationNotes }}</div>
                    </div>
                </div>

                <!-- Product Organization Role Manager for CIR -->
                <div *ngIf="selectedProduct()?.id && clientRecordId" class="mt-6">
                    <!-- This would be rendered by parent component -->
                    <ng-content select="[slot=organization-role-manager]"></ng-content>
                </div>
            </div>

            <!-- Create/Edit Mode -->
            <div *ngIf="currentMode() === 'create' || currentMode() === 'edit'" class="space-y-4">
                <div class="flex items-center justify-between">
                    <h3 class="text-lg font-medium">
                        {{ currentMode() === 'create' ? 'Create Product' : 'Edit Product' }}
                    </h3>
                    <button
                        type="button"
                        class="p-2 text-gray-400 hover:text-gray-600"
                        (click)="currentMode() === 'create' ? cancelCreate() : cancelEdit()"
                    >
                        <i class="pi pi-times"></i>
                    </button>
                </div>

                <qc-product-basic-form
                    #basicForm
                    [initialProduct]="currentMode() === 'edit' ? selectedProduct() : null"
                    [isEditMode]="currentMode() === 'edit'"
                    (productCreated)="onProductCreatedBasic($event)"
                    (productUpdated)="onProductUpdatedBasic($event)"
                    (cancelled)="currentMode() === 'create' ? cancelCreate() : cancelEdit()"
                />
            </div>
        </div>

        <!-- FULL_FORM MODE: Complete product form with all sections -->
        <qc-product-detail-form
            *ngIf="mode === ProductFormMode.FULL_FORM"
            #detailForm
            [initialProduct]="initialProduct"
            [isCreateMode]="isCreateMode"
            [loading]="loading"
            (formSubmit)="onFormSubmit($event)"
            (validationChange)="onValidationChange($event)"
        />
    `,
})
export class ProductFormContainerComponent implements OnInit, OnDestroy {
    @Input() initialProduct: ProductResponseDto | null = null;
    @Input() isCreateMode: boolean = false;
    @Input() mode: ProductFormMode = ProductFormMode.FULL_FORM;
    @Input() label: string = 'Product';
    @Input() required: boolean = false;
    @Input() disabled: boolean = false;
    @Input() showCreateButton: boolean = true;
    @Input() clientRecordId: string | null = null;
    @Input() loading: boolean = false;

    @Output() formSubmit = new EventEmitter<CreateProductRequestDto>();
    @Output() validationChange = new EventEmitter<boolean>();
    @Output() productSelected = new EventEmitter<ProductResponseDto>();
    @Output() productCleared = new EventEmitter<void>();
    @Output() productUpdated = new EventEmitter<ProductResponseDto>();

    @ViewChild('basicForm') basicFormComponent?: ProductBasicFormComponent;
    @ViewChild('detailForm') detailFormComponent?: ProductDetailFormComponent;

    private formService = inject(ProductFormService);
    private destroy$ = new Subject<void>();

    selectedProduct = signal<ProductResponseDto | null>(null);
    currentMode = signal<ProductCurrentMode>('search');
    touched = signal<boolean>(false);

    readonly ProductFormMode = ProductFormMode;

    isValid = computed(() => {
        if (this.mode === ProductFormMode.SELECTOR) {
            if (!this.required) return true;
            return !!this.selectedProduct();
        }

        if (this.mode === ProductFormMode.BASIC_FORM) {
            if (this.currentMode() === 'display' || this.currentMode() === 'search') {
                return true;
            }
            return this.basicFormComponent?.form?.valid || false;
        }

        if (this.mode === ProductFormMode.FULL_FORM) {
            return this.detailFormComponent?.isValid() || false;
        }

        return false;
    });

    hasValidationError = computed(() => {
        return this.mode === ProductFormMode.SELECTOR && this.required && this.touched() && !this.selectedProduct();
    });

    ngOnInit() {
        // Initialize based on mode and initial values
        if (this.mode === ProductFormMode.SELECTOR && this.initialProduct) {
            this.selectedProduct.set(this.initialProduct);
        } else if (this.mode === ProductFormMode.BASIC_FORM) {
            if (this.initialProduct) {
                this.selectedProduct.set(this.initialProduct);
                this.currentMode.set('display');
            } else {
                this.currentMode.set('search');
            }
        }
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    // SELECTOR mode event handlers
    onProductSelected(product: ProductResponseDto): void {
        this.selectedProduct.set(product);
        this.productSelected.emit(product);
        this.validationChange.emit(this.isValid());
    }

    onProductCleared(): void {
        this.selectedProduct.set(null);
        if (this.mode === ProductFormMode.BASIC_FORM) {
            this.currentMode.set('search');
        }
        this.productCleared.emit();
        this.validationChange.emit(this.isValid());
    }

    onValidationChange(isValid: boolean): void {
        this.validationChange.emit(isValid);
    }

    // BASIC_FORM mode event handlers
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

    // BASIC_FORM mode navigation
    switchToCreateMode(): void {
        this.currentMode.set('create');
    }

    switchToEditMode(): void {
        this.currentMode.set('edit');
    }

    switchToSearchMode(): void {
        this.currentMode.set('search');
        this.selectedProduct.set(null);
    }

    cancelCreate(): void {
        this.currentMode.set('search');
    }

    cancelEdit(): void {
        this.currentMode.set('display');
    }

    // FULL_FORM mode event handlers
    onFormSubmit(formValue: CreateProductRequestDto): void {
        this.formSubmit.emit(formValue);
    }

    // Public API methods (for compatibility with original component)
    getFormValue(): CreateProductRequestDto | null {
        if (this.mode === ProductFormMode.FULL_FORM) {
            return this.detailFormComponent?.getFormValue() || null;
        }

        if (this.mode === ProductFormMode.BASIC_FORM && this.basicFormComponent) {
            return this.basicFormComponent.form?.value || null;
        }

        return null;
    }

    resetForm(): void {
        this.selectedProduct.set(null);
        this.currentMode.set('search');
        this.touched.set(false);

        if (this.detailFormComponent) {
            this.detailFormComponent.resetForm();
        }

        if (this.basicFormComponent) {
            this.basicFormComponent.resetForm();
        }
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

    // Getter for backward compatibility
    get serverOrganizationRoles() {
        return this.detailFormComponent?.formData()?.serverOrganizationRoles || [];
    }

    get serverTestingRequirements() {
        return this.detailFormComponent?.formData()?.serverTestingRequirements || [];
    }

    // Setters for backward compatibility (used by parent components)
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

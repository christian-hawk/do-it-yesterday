import { Component, OnInit, inject, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormControl } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { Button } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DialogModule } from 'primeng/dialog';

import { BaseFormComponent } from '../core/base-form.component';
import { ValidationEngineService } from '../core/validation/validation-engine.service';
import { FormSectionType } from '../core/form-section.interface';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { takeUntil } from 'rxjs/operators';

enum ProductFormMode {
    SEARCH = 'search',
    CREATE = 'create',
    DISPLAY = 'display',
}

interface ProductOption {
    id: string;
    productName: string;
    alternateName?: string;
    approvalLaunchNotes?: string;
    discontinuationNotes?: string;
}

@Component({
    selector: 'qc-products-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule,
        AutoCompleteModule,
        Button,
        CardModule,
        DialogModule,
    ],
    template: `
        <div class="space-y-6">
            <div *ngIf="mode() === 'search'" class="space-y-6">
                <div class="space-y-3">
                    <div class="relative">
                        <p-autoComplete
                            [formControl]="searchControl"
                            [suggestions]="filteredProducts()"
                            field="productName"
                            placeholder="Type to search for existing products..."
                            (completeMethod)="searchProducts($event)"
                            (onSelect)="onProductSelected($event)"
                            (onFocus)="onSearchFocus()"
                            [dropdown]="true"
                            styleClass="w-full"
                            inputStyleClass="w-full p-3"
                            panelStyleClass="autocomplete-panel"
                            scrollHeight="200px"
                            [minLength]="2"
                            appendTo="body"
                            [class.ng-invalid]="!selectedProduct() && searchControl.touched"
                            [class.ng-touched]="searchControl.touched"
                            [class.border-rose-500]="!selectedProduct() && searchControl.touched"
                        >
                            <ng-template let-product pTemplate="item">
                                <div class="p-3 hover:bg-gray-50">
                                    <div class="font-medium text-gray-900">{{ product.productName }}</div>
                                    <div class="text-sm text-gray-500 mt-1" *ngIf="product.alternateName">
                                        {{ product.alternateName }}
                                    </div>
                                </div>
                            </ng-template>
                        </p-autoComplete>
                    </div>
                    <div *ngIf="!selectedProduct() && searchControl.touched" class="text-rose-500 text-sm">
                        Please select a product from the list or create a new one
                    </div>
                </div>
                <div class="text-center">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="switchToCreateMode()"
                        icon="pi pi-plus"
                        label="Add New Product"
                        size="small"
                    />
                </div>
            </div>

            <div *ngIf="mode() === 'display'" class="space-y-4">
                <div class="mb-4 flex justify-between items-center">
                    <h3 class="text-lg font-semibold text-gray-800">{{ selectedProduct()?.productName }}</h3>
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="openEditModal()"
                        icon="pi pi-pencil"
                        label="Edit Product"
                        size="small"
                    />
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div *ngIf="selectedProduct()?.alternateName">
                        <label class="block text-sm mb-1"> Alternate Name </label>
                        <div>{{ selectedProduct()?.alternateName }}</div>
                    </div>

                    <div *ngIf="selectedProduct()?.approvalLaunchNotes" class="md:col-span-2">
                        <label class="block text-sm mb-1"> Approval/Launch Notes </label>
                        <div>{{ selectedProduct()?.approvalLaunchNotes }}</div>
                    </div>

                    <div *ngIf="selectedProduct()?.discontinuationNotes" class="md:col-span-2">
                        <label class="block text-sm mb-1"> Discontinuation Notes </label>
                        <div>{{ selectedProduct()?.discontinuationNotes }}</div>
                    </div>
                </div>
            </div>

            <div *ngIf="mode() === 'create'" class="space-y-4">
                <p-button
                    severity="secondary"
                    variant="outlined"
                    (click)="switchToSearchMode()"
                    icon="pi pi-arrow-left"
                    label="Back to Search"
                    size="small"
                    styleClass="mb-4"
                />

                <!-- Validation Summary -->
                <div
                    *ngIf="form.invalid && (form.dirty || form.touched)"
                    class="bg-red-50 border border-red-200 rounded-lg p-4 mb-6"
                >
                    <div class="flex items-start">
                        <i class="pi pi-exclamation-triangle text-red-500 mt-0.5 mr-3"></i>
                        <div>
                            <h4 class="text-sm font-medium text-red-800">Please correct the following errors:</h4>
                            <ul class="text-sm text-red-700 mt-1 list-disc list-inside">
                                <li *ngIf="hasFieldError('productName')">Product name is required</li>
                                <li *ngIf="hasFieldError('alternateName') && getFieldError('alternateName')">
                                    {{ getFieldError('alternateName') }}
                                </li>
                                <li
                                    *ngIf="hasFieldError('approvalLaunchNotes') && getFieldError('approvalLaunchNotes')"
                                >
                                    {{ getFieldError('approvalLaunchNotes') }}
                                </li>
                                <li
                                    *ngIf="
                                        hasFieldError('discontinuationNotes') && getFieldError('discontinuationNotes')
                                    "
                                >
                                    {{ getFieldError('discontinuationNotes') }}
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>

                <form [formGroup]="form" class="space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block font-medium text-gray-700 mb-2">
                                Product Name
                                <span class="text-red-500">*</span>
                            </label>
                            <input
                                pInputText
                                formControlName="productName"
                                placeholder="Enter product name"
                                class="w-full"
                                [class.border-rose-500]="hasFieldError('productName')"
                            />
                            <div *ngIf="getFieldError('productName')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('productName') }}
                            </div>
                        </div>

                        <div>
                            <label class="block font-medium text-gray-700 mb-2"> Alternate Name </label>
                            <input
                                pInputText
                                formControlName="alternateName"
                                placeholder="Research code or alternate name"
                                class="w-full"
                                [class.border-rose-500]="hasFieldError('alternateName')"
                            />
                            <div *ngIf="getFieldError('alternateName')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('alternateName') }}
                            </div>
                        </div>

                        <div class="md:col-span-2">
                            <label class="block font-medium text-gray-700 mb-2"> Approval/Launch Notes </label>
                            <textarea
                                pTextarea
                                formControlName="approvalLaunchNotes"
                                placeholder="Health Canada approval and launch information"
                                rows="3"
                                class="w-full"
                                [class.border-rose-500]="hasFieldError('approvalLaunchNotes')"
                            >
                            </textarea>
                            <div *ngIf="getFieldError('approvalLaunchNotes')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('approvalLaunchNotes') }}
                            </div>
                        </div>

                        <div class="md:col-span-2">
                            <label class="block font-medium text-gray-700 mb-2"> Discontinuation Notes </label>
                            <textarea
                                pTextarea
                                formControlName="discontinuationNotes"
                                placeholder="Discontinuation details (if applicable)"
                                rows="2"
                                class="w-full"
                                [class.border-rose-500]="hasFieldError('discontinuationNotes')"
                            >
                            </textarea>
                            <div *ngIf="getFieldError('discontinuationNotes')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('discontinuationNotes') }}
                            </div>
                        </div>
                    </div>
                </form>

                <div class="flex justify-end gap-2 mt-6">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="switchToSearchMode()"
                        label="Cancel"
                        size="small"
                    />
                    <p-button
                        severity="primary"
                        (click)="saveNewProduct()"
                        label="Save Product"
                        size="small"
                        [disabled]="!form.valid"
                    />
                </div>
            </div>

            <p-dialog
                [(visible)]="showEditModal"
                [modal]="true"
                [style]="{ width: '50vw' }"
                [draggable]="false"
                [resizable]="false"
                header="Edit Product"
                styleClass="p-dialog-header-minimize"
            >
                <div class="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div class="flex items-start">
                        <span class="material-symbols-outlined w-5 h-5 text-yellow-600 mt-0.5 mr-3"> warning </span>
                        <div>
                            <h4 class="text-sm font-medium text-yellow-800">Global Resource Update</h4>
                            <p class="text-sm text-yellow-700 mt-1">
                                Changes to this product will be visible in all Client Information Records where this
                                product is assigned.
                            </p>
                        </div>
                    </div>
                </div>
                <form [formGroup]="editForm" class="space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block font-medium text-gray-700 mb-2"> Product Name * </label>
                            <input
                                pInputText
                                formControlName="productName"
                                placeholder="Enter product name"
                                class="w-full"
                                [class.border-rose-500]="hasEditFieldError('productName')"
                            />
                            <div *ngIf="getEditFieldError('productName')" class="text-rose-500 text-sm mt-1">
                                {{ getEditFieldError('productName') }}
                            </div>
                        </div>

                        <div>
                            <label class="block font-medium text-gray-700 mb-2"> Alternate Name </label>
                            <input
                                pInputText
                                formControlName="alternateName"
                                placeholder="Research code or alternate name"
                                class="w-full"
                            />
                        </div>

                        <div class="md:col-span-2">
                            <label class="block font-medium text-gray-700 mb-2"> Approval/Launch Notes </label>
                            <textarea
                                pTextarea
                                formControlName="approvalLaunchNotes"
                                placeholder="Health Canada approval and launch information"
                                rows="3"
                                class="w-full"
                            >
                            </textarea>
                        </div>

                        <div class="md:col-span-2">
                            <label class="block font-medium text-gray-700 mb-2"> Discontinuation Notes </label>
                            <textarea
                                pTextarea
                                formControlName="discontinuationNotes"
                                placeholder="Discontinuation details (if applicable)"
                                rows="2"
                                class="w-full"
                            >
                            </textarea>
                        </div>
                    </div>
                </form>

                <div class="flex justify-end gap-2 mt-6">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="closeEditModal()"
                        label="Cancel"
                        size="small"
                    />
                    <p-button
                        severity="primary"
                        (click)="saveProductEdit()"
                        label="Save Changes"
                        size="small"
                        [disabled]="!editForm.valid"
                    />
                </div>
            </p-dialog>
        </div>
    `,
})
export class ProductsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.PRODUCTS;

    private clientRecordsService = inject(ClientRecordsService);
    private validationEngine = inject(ValidationEngineService);

    mode = signal<ProductFormMode>(ProductFormMode.SEARCH);
    selectedProduct = signal<ProductOption | null>(null);
    allProducts = signal<ProductOption[]>([]);
    filteredProducts = signal<ProductOption[]>([]);
    showEditModal = signal<boolean>(false);

    searchControl = new FormControl('');
    editForm!: FormGroup;

    isFormValid = computed(() => {
        const currentMode = this.mode();
        if (currentMode === ProductFormMode.DISPLAY) {
            return !!this.selectedProduct();
        } else if (currentMode === ProductFormMode.CREATE) {
            return this.form.valid;
        }
        return !!this.selectedProduct();
    });

    createForm(): FormGroup {
        return this.fb.group({
            id: [''],
            productName: ['', [Validators.required, Validators.maxLength(255)]],
            alternateName: ['', [Validators.maxLength(255)]],
            approvalLaunchNotes: ['', [Validators.maxLength(1000)]],
            discontinuationNotes: ['', [Validators.maxLength(1000)]],
        });
    }

    createEditForm(): FormGroup {
        return this.fb.group({
            id: [''],
            productName: ['', [Validators.required, Validators.maxLength(255)]],
            alternateName: ['', [Validators.maxLength(255)]],
            approvalLaunchNotes: ['', [Validators.maxLength(1000)]],
            discontinuationNotes: ['', [Validators.maxLength(1000)]],
        });
    }

    validateAndShowErrors(): void {
        console.log('Form validation - Status:', this.form.status);
        console.log('Form validation - Mode:', this.mode());
        console.log('Form validation - Selected product:', this.selectedProduct());

        this.form.markAllAsTouched();
        this.form.updateValueAndValidity();

        this.markSearchAsTouched();

        if (this.form.invalid) {
            console.log('Form contains errors');
            const firstErrorField = document.querySelector('.border-rose-500');
            if (firstErrorField) {
                firstErrorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        } else if (!this.selectedProduct()) {
            console.log('No product selected - form invalid');
            const searchField = document.querySelector('p-autoComplete input');
            if (searchField) {
                searchField.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        } else {
            console.log('Form is valid!');
        }
    }

    private markSearchAsTouched(): void {
        // Mark search control as touched to show validation errors
        this.searchControl.markAsTouched();
    }

    onSearchFocus(): void {
        // Mark search control as touched when user focuses on it
        this.searchControl.markAsTouched();
    }

    // BaseFormComponent interface method
    override validate(): boolean {
        console.log('Products form validate() called');
        console.log('Products form validate() - Mode:', this.mode());
        console.log('Products form validate() - Selected product:', this.selectedProduct());

        this.form.markAllAsTouched();
        this.form.updateValueAndValidity();
        this.markSearchAsTouched();

        this.validationChange.emit(this.isFormValid());

        return this.isFormValid();
    }

    override ngOnInit(): void {
        super.ngOnInit();
        this.editForm = this.createEditForm();
        this.loadAllProducts();
        this.setupValidationWatcher();
        this.checkInitialData();
    }

    private checkInitialData(): void {
        if (this.initialData && this.initialData.id) {
            this.selectedProduct.set(this.initialData);
            this.mode.set(ProductFormMode.DISPLAY);
            this.form.patchValue({
                id: this.initialData.id,
                productName: this.initialData.productName,
                alternateName: this.initialData.alternateName,
                approvalLaunchNotes: this.initialData.approvalLaunchNotes,
                discontinuationNotes: this.initialData.discontinuationNotes,
            });
            this.formChange.emit(this.form.value);
        }
        this.validationChange.emit(this.isFormValid());
    }

    private loadAllProducts(): void {
        this.clientRecordsService
            .getAllProducts()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (products) => {
                    this.allProducts.set(products);
                },
                error: (error) => {
                    console.error('Error loading products:', error);
                },
            });
    }

    private setupValidationWatcher(): void {
        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.validationChange.emit(this.isFormValid());
        });

        this.form.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            if (this.mode() === ProductFormMode.CREATE) {
                this.formChange.emit(this.form.value);
            }
        });
    }

    searchProducts(event: any): void {
        const query = event.query?.toLowerCase() || '';
        const filtered = this.allProducts().filter(
            (product) =>
                product.productName.toLowerCase().includes(query) ||
                (product.alternateName && product.alternateName.toLowerCase().includes(query)),
        );
        this.filteredProducts.set(filtered);
    }

    onProductSelected(event: any): void {
        const product: ProductOption = event.value || event;
        this.selectedProduct.set(product);
        this.mode.set(ProductFormMode.DISPLAY);
        this.form.patchValue({
            id: product.id,
            productName: product.productName,
            alternateName: product.alternateName,
            approvalLaunchNotes: product.approvalLaunchNotes,
            discontinuationNotes: product.discontinuationNotes,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isFormValid());
    }

    switchToCreateMode(): void {
        this.mode.set(ProductFormMode.CREATE);
        this.form.reset();
        this.form.markAsUntouched();
        this.form.markAsPristine();
        this.selectedProduct.set(null);
        this.searchControl.setValue('');
        this.searchControl.markAsUntouched();
        this.validationChange.emit(this.isFormValid());
    }

    switchToSearchMode(): void {
        this.mode.set(ProductFormMode.SEARCH);
        this.form.reset();
        this.selectedProduct.set(null);
        this.searchControl.setValue('');
        this.searchControl.markAsUntouched();
        this.validationChange.emit(this.isFormValid());
    }

    openEditModal(): void {
        const product = this.selectedProduct();
        if (product) {
            this.editForm.patchValue({
                id: product.id,
                productName: product.productName,
                alternateName: product.alternateName,
                approvalLaunchNotes: product.approvalLaunchNotes,
                discontinuationNotes: product.discontinuationNotes,
            });
            this.showEditModal.set(true);
        }
    }

    closeEditModal(): void {
        this.showEditModal.set(false);
        this.editForm.reset();
    }

    saveNewProduct(): void {
        if (this.form.valid) {
            const formValue = this.form.value;
            const newProduct = {
                productName: formValue.productName,
                alternateName: formValue.alternateName,
                approvalLaunchNotes: formValue.approvalLaunchNotes,
                discontinuationNotes: formValue.discontinuationNotes,
            };

            this.clientRecordsService
                .createProduct(newProduct)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (createdProduct) => {
                        this.selectedProduct.set(createdProduct);

                        this.form.patchValue({
                            id: createdProduct.id,
                            productName: createdProduct.productName,
                            alternateName: createdProduct.alternateName,
                            approvalLaunchNotes: createdProduct.approvalLaunchNotes,
                            discontinuationNotes: createdProduct.discontinuationNotes,
                        });

                        // Add new product to the list
                        const products = this.allProducts();
                        this.allProducts.set([...products, createdProduct]);

                        this.mode.set(ProductFormMode.DISPLAY);
                        this.formChange.emit(this.form.value);
                        this.validationChange.emit(this.isFormValid());

                        console.log('Product created successfully');
                    },
                    error: (error) => {
                        console.error('Error creating product:', error);
                    },
                });
        }
    }

    saveProductEdit(): void {
        if (this.editForm.valid) {
            const editedProduct = this.editForm.value;

            this.clientRecordsService
                .updateProduct(editedProduct.id, editedProduct)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (updatedProduct) => {
                        this.selectedProduct.set(updatedProduct);

                        this.form.patchValue({
                            id: updatedProduct.id,
                            productName: updatedProduct.productName,
                            alternateName: updatedProduct.alternateName,
                            approvalLaunchNotes: updatedProduct.approvalLaunchNotes,
                            discontinuationNotes: updatedProduct.discontinuationNotes,
                        });

                        const products = this.allProducts();
                        const index = products.findIndex((p) => p.id === updatedProduct.id);
                        if (index !== -1) {
                            products[index] = updatedProduct;
                            this.allProducts.set([...products]);
                        }

                        this.formChange.emit(this.form.value);
                        this.closeEditModal();

                        console.log('Product updated successfully');
                    },
                    error: (error) => {
                        console.error('Error updating product:', error);
                    },
                });
        }
    }

    hasEditFieldError(fieldName: string): boolean {
        const field = this.editForm.get(fieldName);
        return !!(field && field.invalid && (field.dirty || field.touched));
    }

    override hasFieldError(fieldName: string): boolean {
        const field = this.form.get(fieldName);
        return !!(field && field.errors && field.touched);
    }

    getEditFieldError(fieldName: string): string | null {
        const field = this.editForm.get(fieldName);
        if (field && field.errors && (field.dirty || field.touched)) {
            if (field.errors['required']) {
                return this.getFieldName(fieldName) + ' is required';
            }
            if (field.errors['maxlength']) {
                const maxLength = field.errors['maxlength'].requiredLength;
                return this.getFieldName(fieldName) + ` cannot exceed ${maxLength} characters`;
            }
            if (field.errors['email']) {
                return `Please enter a valid email address`;
            }
        }
        return null;
    }

    override getFieldError(fieldName: string): string | null {
        const field = this.form.get(fieldName);
        if (field && field.errors && field.touched) {
            if (field.errors['required']) {
                return this.getFieldName(fieldName) + ' is required';
            }
            if (field.errors['maxlength']) {
                const maxLength = field.errors['maxlength'].requiredLength;
                return this.getFieldName(fieldName) + ` cannot exceed ${maxLength} characters`;
            }
            if (field.errors['email']) {
                return `Please enter a valid email address`;
            }
            if (field.errors['pattern']) {
                return this.getFieldName(fieldName) + ' has invalid format';
            }
        }
        return null;
    }

    private getFieldName(fieldName: string): string {
        const fieldNames: { [key: string]: string } = {
            productName: 'Product name',
            alternateName: 'Alternate name',
            approvalLaunchNotes: 'Approval/Launch notes',
            discontinuationNotes: 'Discontinuation notes',
        };
        return fieldNames[fieldName] || fieldName;
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
        this.destroy$.next();
        this.destroy$.complete();
    }
}

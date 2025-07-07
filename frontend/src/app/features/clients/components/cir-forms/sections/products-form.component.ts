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
                            [dropdown]="true"
                            styleClass="w-full"
                            inputStyleClass="w-full p-3"
                            panelStyleClass="autocomplete-panel"
                            scrollHeight="200px"
                            [minLength]="2"
                            appendTo="body"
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
                        <label class="block text-sm font-medium text-gray-700 mb-1"> Alternate Name </label>
                        <div class="text-gray-900">{{ selectedProduct()?.alternateName }}</div>
                    </div>

                    <div *ngIf="selectedProduct()?.approvalLaunchNotes" class="md:col-span-2">
                        <label class="block text-sm font-medium text-gray-700 mb-1"> Approval/Launch Notes </label>
                        <div class="text-gray-900">{{ selectedProduct()?.approvalLaunchNotes }}</div>
                    </div>

                    <div *ngIf="selectedProduct()?.discontinuationNotes" class="md:col-span-2">
                        <label class="block text-sm font-medium text-gray-700 mb-1"> Discontinuation Notes </label>
                        <div class="text-gray-900">{{ selectedProduct()?.discontinuationNotes }}</div>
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

                <form [formGroup]="form" class="space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block font-medium text-gray-700 mb-2"> Product Name * </label>
                            <input
                                pInputText
                                formControlName="productName"
                                placeholder="Enter product name"
                                class="w-full"
                                [class.ng-invalid]="hasFieldError('productName')"
                            />
                            <div *ngIf="getFieldError('productName')" class="error-message">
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
            </div>

            <!-- Edit Product Modal -->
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
                        <svg class="w-5 h-5 text-yellow-600 mt-0.5 mr-3" fill="currentColor" viewBox="0 0 20 20">
                            <path
                                fill-rule="evenodd"
                                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                                clip-rule="evenodd"
                            />
                        </svg>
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
                                [class.ng-invalid]="hasEditFieldError('productName')"
                            />
                            <div *ngIf="getEditFieldError('productName')" class="error-message">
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
    styles: [
        `
            .form-field > * + * {
                margin-top: 0.25rem;
            }

            :host ::ng-deep .autocomplete-panel {
                z-index: 9999 !important;
                box-shadow:
                    0 4px 6px -1px rgba(0, 0, 0, 0.1),
                    0 2px 4px -1px rgba(0, 0, 0, 0.06);
                border: 1px solid #e5e7eb;
                border-radius: 0.375rem;
                background: white;
            }

            :host ::ng-deep .p-autocomplete-panel {
                z-index: 9999 !important;
            }

            .error-message {
                color: #f43f5e;
                font-size: 0.75rem;
                margin-top: 0.25rem;
            }
        `,
    ],
})
export class ProductsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.PRODUCTS;

    private clientRecordsService = inject(ClientRecordsService);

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
        return false;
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
        this.selectedProduct.set(null);
        this.validationChange.emit(this.isFormValid());
    }

    switchToSearchMode(): void {
        this.mode.set(ProductFormMode.SEARCH);
        this.form.reset();
        this.selectedProduct.set(null);
        this.searchControl.setValue('');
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

    saveProductEdit(): void {
        if (this.editForm.valid) {
            const editedProduct = this.editForm.value;

            this.clientRecordsService
                .updateProduct(editedProduct.id, editedProduct)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (updatedProduct) => {
                        // Update the selected product
                        this.selectedProduct.set(updatedProduct);

                        // Update the form
                        this.form.patchValue({
                            id: updatedProduct.id,
                            productName: updatedProduct.productName,
                            alternateName: updatedProduct.alternateName,
                            approvalLaunchNotes: updatedProduct.approvalLaunchNotes,
                            discontinuationNotes: updatedProduct.discontinuationNotes,
                        });

                        // Update the products list
                        const products = this.allProducts();
                        const index = products.findIndex((p) => p.id === updatedProduct.id);
                        if (index !== -1) {
                            products[index] = updatedProduct;
                            this.allProducts.set([...products]);
                        }

                        this.formChange.emit(this.form.value);
                        this.closeEditModal();

                        // Show success message or notification here
                        console.log('Product updated successfully');
                    },
                    error: (error) => {
                        console.error('Error updating product:', error);
                        // Show error message or notification here
                    },
                });
        }
    }

    hasEditFieldError(fieldName: string): boolean {
        const field = this.editForm.get(fieldName);
        return !!(field && field.invalid && (field.dirty || field.touched));
    }

    getEditFieldError(fieldName: string): string | null {
        const field = this.editForm.get(fieldName);
        if (field && field.errors && (field.dirty || field.touched)) {
            if (field.errors['required']) {
                return `${fieldName} is required`;
            }
            if (field.errors['maxlength']) {
                return `${fieldName} is too long`;
            }
            if (field.errors['email']) {
                return `Please enter a valid email address`;
            }
        }
        return null;
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
        this.destroy$.next();
        this.destroy$.complete();
    }
}

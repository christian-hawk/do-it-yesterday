import { Component, OnInit, Input, Output, EventEmitter, inject, signal, computed, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormControl, FormBuilder } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { Button } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ClientRecordsService } from '../../../core/services/client-records.service';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

interface ProductOption {
    id: string;
    productName?: string;
    alternateName?: string;
    approvalLaunchNotes?: string;
    discontinuationNotes?: string;
}

@Component({
    selector: 'qc-product-selector',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule,
        AutoCompleteModule,
        Button,
        DialogModule,
    ],
    template: `
        <div class="form-field">
            <label class="block font-medium text-gray-700 mb-1">
                {{ label }}
                <span class="text-red-500" *ngIf="required">*</span>
            </label>
            <div *ngIf="!selectedProduct()" class="space-y-3">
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
                    [disabled]="disabled"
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
                <div class="text-center">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="openCreateModal()"
                        icon="pi pi-plus"
                        label="Add New Product"
                        size="small"
                        [disabled]="disabled"
                    />
                </div>
            </div>
            <div *ngIf="selectedProduct()" class="selected-item-container">
                <div class="selected-item">
                    <div class="flex justify-between items-start">
                        <div>
                            <div class="font-medium text-gray-900">{{ selectedProduct()?.productName }}</div>
                            <div class="text-sm text-gray-500 mt-1" *ngIf="selectedProduct()?.alternateName">
                                {{ selectedProduct()?.alternateName }}
                            </div>
                        </div>
                        <p-button
                            severity="secondary"
                            variant="text"
                            (click)="clearSelection()"
                            icon="pi pi-times"
                            size="small"
                            [disabled]="disabled"
                        />
                    </div>
                </div>
            </div>
        </div>

        <!-- Create Product Modal -->
        <p-dialog
            [(visible)]="showCreateModal"
            [modal]="true"
            [style]="{ width: '50vw' }"
            [draggable]="false"
            [resizable]="false"
            header="Create New Product"
            styleClass="p-dialog-header-minimize"
        >
            <form [formGroup]="createForm" class="space-y-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="block font-medium text-gray-700 mb-2"> Product Name * </label>
                        <input
                            pInputText
                            formControlName="productName"
                            placeholder="Enter product name"
                            class="w-full"
                            [class.ng-invalid]="hasCreateFieldError('productName')"
                        />
                        <div *ngIf="getCreateFieldError('productName')" class="error-message">
                            {{ getCreateFieldError('productName') }}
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
                    (click)="closeCreateModal()"
                    label="Cancel"
                    size="small"
                />
                <p-button
                    severity="primary"
                    (click)="saveNewProduct()"
                    label="Create Product"
                    size="small"
                    [disabled]="!createForm.valid"
                />
            </div>
        </p-dialog>
    `,
    styles: [
        `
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

            .selected-item-container {
                /* Remove extra spacing */
            }

            .selected-item {
                padding: 0.75rem;
                border: 1px solid #d1d5db;
                border-radius: 0.375rem;
                background: white;
                transition: border-color 0.2s ease;
            }

            .selected-item:hover {
                border-color: #9ca3af;
            }

            .error-message {
                color: #f43f5e;
                font-size: 0.75rem;
                margin-top: 0.25rem;
            }
        `,
    ],
})
export class ProductSelectorComponent implements OnInit, OnDestroy {
    @Input() label: string = 'Product';
    @Input() required: boolean = false;
    @Input() disabled: boolean = false;
    @Input() initialValue: ProductOption | null = null;
    @Output() productSelected = new EventEmitter<ProductOption>();
    @Output() productCleared = new EventEmitter<void>();

    private clientRecordsService = inject(ClientRecordsService);
    private fb = inject(FormBuilder);
    private destroy$ = new Subject<void>();

    selectedProduct = signal<ProductOption | null>(null);
    allProducts = signal<ProductOption[]>([]);
    filteredProducts = signal<ProductOption[]>([]);

    searchControl = new FormControl('');
    createForm!: FormGroup;
    showCreateModal = false;

    ngOnInit(): void {
        this.setupCreateForm();
        this.loadProducts();

        if (this.initialValue) {
            // If initialValue only has ID, wait for products to load and find the full product
            if (this.initialValue.id && !this.initialValue.productName) {
                this.loadProductById(this.initialValue.id);
            } else {
                this.selectedProduct.set(this.initialValue);
            }
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private setupCreateForm(): void {
        this.createForm = this.fb.group({
            productName: ['', [Validators.required, Validators.maxLength(255)]],
            alternateName: ['', [Validators.maxLength(255)]],
            approvalLaunchNotes: ['', [Validators.maxLength(1000)]],
            discontinuationNotes: ['', [Validators.maxLength(1000)]],
        });
    }

    private loadProducts(): void {
        this.clientRecordsService
            .getAllProducts()
            .pipe(takeUntil(this.destroy$))
            .subscribe((products: any[]) => {
                const productOptions = products.map((product: any) => ({
                    id: product.id,
                    productName: product.productName,
                    alternateName: product.alternateName,
                    approvalLaunchNotes: product.approvalLaunchNotes,
                    discontinuationNotes: product.discontinuationNotes,
                }));
                this.allProducts.set(productOptions);

                // If we have a pending initial value with only ID, find and set the full product
                if (this.initialValue && this.initialValue.id && !this.initialValue.productName) {
                    const foundProduct = productOptions.find((p) => p.id === this.initialValue!.id);
                    if (foundProduct) {
                        this.selectedProduct.set(foundProduct);
                    }
                }
            });
    }

    private loadProductById(productId: string): void {
        // This method is called when initialValue only has ID
        // The actual loading is handled in loadProducts() above
        // Just keep the initial value for now
        this.selectedProduct.set(this.initialValue);
    }

    searchProducts(event: any): void {
        const query = event.query?.toLowerCase() || '';
        const filtered = this.allProducts().filter(
            (product) =>
                (product.productName && product.productName.toLowerCase().includes(query)) ||
                (product.alternateName && product.alternateName.toLowerCase().includes(query)),
        );
        this.filteredProducts.set(filtered);
    }

    onProductSelected(event: any): void {
        const product: ProductOption = event.value || event;
        this.selectedProduct.set(product);
        this.productSelected.emit(product);
    }

    clearSelection(): void {
        this.selectedProduct.set(null);
        this.searchControl.setValue('');
        this.productCleared.emit();
    }

    openCreateModal(): void {
        this.showCreateModal = true;
        this.createForm.reset();
    }

    closeCreateModal(): void {
        this.showCreateModal = false;
        this.createForm.reset();
    }

    saveNewProduct(): void {
        if (this.createForm.valid) {
            const productData = this.createForm.value;

            this.clientRecordsService
                .createProduct(productData)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (newProduct: any) => {
                        const newProductOption: ProductOption = {
                            id: newProduct.id,
                            productName: newProduct.productName,
                            alternateName: newProduct.alternateName,
                            approvalLaunchNotes: newProduct.approvalLaunchNotes,
                            discontinuationNotes: newProduct.discontinuationNotes,
                        };

                        // Update products list
                        const currentProducts = this.allProducts();
                        this.allProducts.set([...currentProducts, newProductOption]);

                        // Select the new product
                        this.selectedProduct.set(newProductOption);
                        this.productSelected.emit(newProductOption);

                        // Close modal
                        this.closeCreateModal();
                    },
                    error: (error) => {
                        console.error('Error creating product:', error);
                    },
                });
        }
    }

    hasCreateFieldError(fieldName: string): boolean {
        const field = this.createForm.get(fieldName);
        return !!(field && field.invalid && (field.dirty || field.touched));
    }

    getCreateFieldError(fieldName: string): string | null {
        const field = this.createForm.get(fieldName);
        if (field && field.errors && (field.dirty || field.touched)) {
            if (field.errors['required']) {
                return `${fieldName} is required`;
            }
            if (field.errors['maxlength']) {
                return `${fieldName} is too long`;
            }
        }
        return null;
    }
}

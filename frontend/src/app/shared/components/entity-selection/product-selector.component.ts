import {
    Component,
    OnInit,
    OnChanges,
    SimpleChanges,
    Input,
    Output,
    EventEmitter,
    inject,
    signal,
    OnDestroy,
    ChangeDetectorRef,
    computed,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormControl, FormBuilder } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { Button } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TextareaModule } from 'primeng/textarea';
import { ClientRecordsService } from '../../../core/services/client-records.service';
import { ProductResponseDto } from '@qc/shared';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

@Component({
    selector: 'qc-product-selector',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        AutoCompleteModule,
        Button,
        DialogModule,
        TextareaModule,
    ],
    template: `
        <div class="form-field">
            <label class="block text-sm mb-1">
                {{ label }}
                <span *ngIf="required">*</span>
            </label>
            <div *ngIf="!selectedProduct()" class="space-y-3">
                <p-autoComplete
                    [formControl]="searchControl"
                    [suggestions]="filteredProducts"
                    optionLabel="productName"
                    placeholder="Type to search for existing products..."
                    (completeMethod)="searchProducts($event)"
                    (onSelect)="onProductSelected($event)"
                    (onClear)="onClear()"
                    (onFocus)="onFocus()"
                    [dropdown]="true"
                    styleClass="w-full"
                    inputStyleClass="w-full p-3"
                    panelStyleClass="autocomplete-panel"
                    scrollHeight="200px"
                    [minLength]="0"
                    appendTo="body"
                    [class.border-rose-500]="hasValidationError()"
                >
                    <ng-template let-product pTemplate="item">
                        <div class="p-2">
                            <div class="font-medium text-gray-900">{{ product.productName }}</div>
                            <div class="text-sm text-gray-500 mt-1" *ngIf="product.alternateName">
                                {{ product.alternateName }}
                            </div>
                        </div>
                    </ng-template>
                </p-autoComplete>
                <div *ngIf="showCreateButton" class="text-center mt-3">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="openCreateModal()"
                        icon="pi pi-plus"
                        label="Add New Product"
                        size="small"
                        [disabled]="disabled || searchControl.disabled"
                    />
                </div>
            </div>
            <div
                *ngIf="selectedProduct()"
                class="flex justify-between items-start border border-gray-200 rounded-md p-3"
            >
                <div class="flex self-center">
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
                    [disabled]="disabled || searchControl.disabled"
                />
            </div>
            <div *ngIf="hasValidationError()" class="text-rose-500 text-sm mt-1">
                {{ getValidationError() }}
            </div>
        </div>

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
                            [class.border-rose-500]="hasCreateFieldError('productName')"
                        />
                        <div *ngIf="getCreateFieldError('productName')" class="text-rose-500 text-sm mt-1">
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
                            pInputTextarea
                            formControlName="approvalLaunchNotes"
                            placeholder="Health Canada approval and launch information"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2"> Discontinuation Notes </label>
                        <textarea
                            pInputTextarea
                            formControlName="discontinuationNotes"
                            placeholder="Discontinuation details (if applicable)"
                            rows="2"
                            class="w-full"
                        ></textarea>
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
})
export class ProductSelectorComponent implements OnInit, OnDestroy, OnChanges {
    @Input() label: string = 'Product';
    @Input() required: boolean = false;
    @Input() disabled: boolean = false;
    @Input() showCreateButton: boolean = true;
    @Input() initialValue: Partial<ProductResponseDto> | null = null;
    @Output() productSelected = new EventEmitter<ProductResponseDto>();
    @Output() productCleared = new EventEmitter<void>();
    @Output() validationChange = new EventEmitter<boolean>();

    private fb = inject(FormBuilder);
    private clientRecordsService = inject(ClientRecordsService);
    private cdr = inject(ChangeDetectorRef);
    private destroy$ = new Subject<void>();

    selectedProduct = signal<ProductResponseDto | null>(null);
    allProducts = signal<ProductResponseDto[]>([]);
    filteredProducts: ProductResponseDto[] = [];
    searchControl = new FormControl('', { nonNullable: true });
    createForm!: FormGroup;
    showCreateModal = false;
    touched = signal<boolean>(false);

    private loadedProductId: string | null = null;
    private allProductsLoaded = false;

    isValid = computed(() => {
        if (!this.required) return true;
        return !!this.selectedProduct();
    });

    hasValidationError = computed(() => {
        return this.required && this.touched() && !this.selectedProduct();
    });

    getValidationError(): string {
        if (!this.hasValidationError()) return '';
        return 'Please select a product from the list or create a new one';
    }

    ngOnInit(): void {
        this.setupCreateForm();
        this.updateDisabledState();
        this.handleInitialValue();
        this.emitValidationChange();
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['initialValue'] && !changes['initialValue'].firstChange) {
            this.handleInitialValue();
        }
        if (changes['disabled']) {
            this.updateDisabledState();
        }
        if (changes['required']) {
            this.emitValidationChange();
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private emitValidationChange(): void {
        this.validationChange.emit(this.isValid());
    }

    private updateDisabledState(): void {
        if (this.disabled) {
            this.searchControl.disable();
        } else {
            this.searchControl.enable();
        }
    }

    private setupCreateForm(): void {
        this.createForm = this.fb.group({
            productName: ['', [Validators.required]],
            alternateName: [''],
            approvalLaunchNotes: [''],
            discontinuationNotes: [''],
        });
    }

    private handleInitialValue(): void {
        if (this.initialValue) {
            if (this.initialValue.productName) {
                this.selectedProduct.set(this.initialValue as ProductResponseDto);
            } else if (this.initialValue.id && this.loadedProductId !== this.initialValue.id) {
                this.loadProductById(this.initialValue.id);
            }
        } else {
            this.selectedProduct.set(null);
            this.loadedProductId = null;
        }
        this.emitValidationChange();
    }

    private loadProductById(productId: string): void {
        this.loadedProductId = productId;
        this.clientRecordsService
            .getProduct(productId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (product: ProductResponseDto) => {
                    this.selectedProduct.set(product);
                    this.emitValidationChange();
                },
                error: (error: any) => {
                    console.error('Error loading product:', error);
                    this.selectedProduct.set(null);
                    this.emitValidationChange();
                },
            });
    }

    onFocus(): void {
        this.touched.set(true);
    }

    searchProducts(event: any): void {
        this.touched.set(true);
        const query = event.query || '';

        if (query.length === 0) {
            if (!this.allProductsLoaded) {
                this.clientRecordsService
                    .getAllProducts()
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (products: ProductResponseDto[]) => {
                            this.allProducts.set(products);
                            this.filteredProducts = [...products];
                            this.allProductsLoaded = true;
                            this.cdr.detectChanges();
                        },
                        error: (error: any) => {
                            console.error('Error loading products:', error);
                            this.filteredProducts = [];
                            this.cdr.detectChanges();
                        },
                    });
            } else {
                this.filteredProducts = [...this.allProducts()];
                this.cdr.detectChanges();
            }
        } else {
            if (this.allProductsLoaded) {
                const filtered = this.allProducts().filter(
                    (product) =>
                        product.productName?.toLowerCase().includes(query.toLowerCase()) ||
                        product.alternateName?.toLowerCase().includes(query.toLowerCase()),
                );
                this.filteredProducts = [...filtered];
                this.cdr.detectChanges();
            } else {
                this.clientRecordsService
                    .getAllProducts()
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (products: ProductResponseDto[]) => {
                            this.allProducts.set(products);
                            this.allProductsLoaded = true;

                            const filtered = products.filter(
                                (product) =>
                                    product.productName?.toLowerCase().includes(query.toLowerCase()) ||
                                    product.alternateName?.toLowerCase().includes(query.toLowerCase()),
                            );
                            this.filteredProducts = [...filtered];
                            this.cdr.detectChanges();
                        },
                        error: (error: any) => {
                            console.error('Error loading products:', error);
                            this.filteredProducts = [];
                            this.cdr.detectChanges();
                        },
                    });
            }
        }
    }

    onProductSelected(event: any): void {
        const product = event.value as ProductResponseDto;
        this.selectedProduct.set(product);
        this.searchControl.setValue('');
        this.productSelected.emit(product);
        this.emitValidationChange();
    }

    onClear(): void {
        this.productCleared.emit();
        this.emitValidationChange();
    }

    clearSelection(): void {
        this.selectedProduct.set(null);
        this.searchControl.setValue('');
        this.productCleared.emit();
        this.emitValidationChange();
    }

    openCreateModal(): void {
        this.showCreateModal = true;
        this.touched.set(true);
    }

    closeCreateModal(): void {
        this.showCreateModal = false;
        this.createForm.reset();
    }

    saveNewProduct(): void {
        if (this.createForm.valid) {
            const formValue = this.createForm.value;
            this.clientRecordsService
                .createProduct(formValue)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (product: ProductResponseDto) => {
                        this.selectedProduct.set(product);
                        this.productSelected.emit(product);
                        this.closeCreateModal();
                        this.allProductsLoaded = false; // Reset to reload products
                        this.emitValidationChange();
                    },
                    error: (error: any) => {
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
        if (!field || !field.errors || !field.touched) {
            return null;
        }

        if (field.errors['required']) {
            return `${fieldName} is required`;
        }

        return 'Invalid field';
    }

    // Public method to manually trigger validation (for external validation)
    markAsTouched(): void {
        this.touched.set(true);
    }
}

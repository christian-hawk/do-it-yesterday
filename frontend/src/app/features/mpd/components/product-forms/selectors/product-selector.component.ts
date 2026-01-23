import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { Subject, takeUntil } from 'rxjs';
import { ProductResponseDto } from '@qc/shared/dto';
import { EntityCacheService } from '@/app/core/services/entity-cache.service';
import { ProductService } from '@/app/core/services/product.service';
import { ProductDetailFormComponent } from '../forms/product-detail-form.component';
import { FormValidationDetails } from '@/app/features/clients/components/cir-forms/core/form-section.interface';

@Component({
    selector: 'qc-product-selector',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        AutoCompleteModule,
        ButtonModule,
        DialogModule,
        ProductDetailFormComponent,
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
                    (onShow)="onDropdownShow()"
                    [dropdown]="true"
                    styleClass="w-full"
                    inputStyleClass="w-full p-3"
                    scrollHeight="200px"
                    [minLength]="0"
                    [class.border-rose-500]="hasValidationError()"
                    [disabled]="disabled"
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
                        (click)="showCreateModal = true"
                        icon="pi pi-plus"
                        label="Add New Product"
                        size="small"
                        [disabled]="disabled"
                    />
                </div>
            </div>

            <div
                *ngIf="selectedProduct()"
                class="flex justify-between items-center border border-gray-200 rounded-md p-3"
            >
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

            <div *ngIf="hasValidationError()" class="text-rose-500 text-sm mt-1">
                {{ getValidationError() }}
            </div>
        </div>

        <!-- Create Modal -->
        <p-dialog [(visible)]="showCreateModal" [modal]="true" [style]="{ width: '50vw' }" header="Create New Product">
            <qc-product-detail-form
                [basicMode]="true"
                [isCreateMode]="true"
                (productCreated)="onProductCreated($event)"
                (cancelled)="onCreateCancelled()"
            />
        </p-dialog>
    `,
})
export class ProductSelectorComponent implements OnInit, OnDestroy {
    @Input() label: string = 'Product';
    @Input() required: boolean = false;
    @Input() disabled: boolean = false;
    @Input() showCreateButton: boolean = true;
    @Input() initialProduct: ProductResponseDto | null = null;
    @Input() deferSave: boolean = false; 
    @Output() productSelected = new EventEmitter<ProductResponseDto>();
    @Output() productCleared = new EventEmitter<void>();
    @Output() validationChange = new EventEmitter<boolean>();
    @Output() validationDetailsChange = new EventEmitter<FormValidationDetails>();
    @Output() productCreatedWithData = new EventEmitter<any>();

    private entityCacheService = inject(EntityCacheService);
    private productService = inject(ProductService);
    private destroy$ = new Subject<void>();

    selectedProduct = signal<ProductResponseDto | null>(null);
    allProducts = signal<ProductResponseDto[]>([]);
    filteredProducts: ProductResponseDto[] = [];
    searchControl = new FormControl('');
    showCreateModal = false;
    touched = signal<boolean>(false);

    isValid = computed(() => {
        if (!this.required) return true;
        return !!this.selectedProduct();
    });

    hasValidationError = computed(() => {
        return this.required && this.touched() && !this.selectedProduct();
    });

    ngOnInit() {
        if (this.initialProduct) {
            this.selectedProduct.set(this.initialProduct);
        }

        const validateAllHandler = () => {
            this.markAsTouched();
        };
        document.addEventListener('validateAllForms', validateAllHandler as EventListener);
        this.destroy$.subscribe(() => {
            document.removeEventListener('validateAllForms', validateAllHandler as EventListener);
        });

        this.emitValidation();
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    getValidationError(): string {
        if (!this.hasValidationError()) return '';
        return 'Please select a product from the list or create a new one';
    }

    searchProducts(event: any): void {
        this.touched.set(true);
        const query = event.query?.toLowerCase() || '';

        if (query.length === 0) {
            if (this.allProducts().length === 0) {
                this.loadAllProducts();
            } else {
                this.filteredProducts = [...this.allProducts()];
            }
        } else {
            const filtered = this.allProducts().filter(
                (product) =>
                    product.productName?.toLowerCase().includes(query) ||
                    product.alternateName?.toLowerCase().includes(query),
            );
            this.filteredProducts = [...filtered];
        }
    }

    onDropdownShow(): void {
        if (this.allProducts().length === 0) {
            this.loadAllProducts();
        }
    }

    onProductSelected(event: any): void {
        const product = event.value as ProductResponseDto;
        this.selectedProduct.set(product);
        this.searchControl.setValue('');
        this.productSelected.emit(product);
        this.emitValidation();
    }

    clearSelection(): void {
        this.selectedProduct.set(null);
        this.searchControl.setValue('');
        this.productCleared.emit();
        this.emitValidation();
    }

    onProductCreated(product: ProductResponseDto): void {
        if (this.deferSave) {
            this.productCreatedWithData.emit(product);
            this.showCreateModal = false;
        } else {
            this.selectedProduct.set(product);
            this.showCreateModal = false;
            this.allProducts.update((products) => [...products, product]);
            this.productSelected.emit(product);
            this.validationChange.emit(this.isValid());
        }
    }

    onCreateCancelled(): void {
        this.showCreateModal = false;
    }

    private loadAllProducts(): void {
        this.entityCacheService
            .getProducts('', 1, 100)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (result) => {
                    this.allProducts.set(result.items);
                    this.filteredProducts = [...result.items];
                },
                error: (error) => console.error('Error loading products:', error),
            });
    }

    markAsTouched(): void {
        this.touched.set(true);
        this.emitValidation();
    }

    private emitValidation(): void {
        const details = this.buildValidationDetails();
        this.validationChange.emit(details.isValid);
        this.validationDetailsChange.emit(details);
    }

    private buildValidationDetails(): FormValidationDetails {
        if (!this.required) {
            return { isValid: true, errors: [] };
        }

        if (this.selectedProduct()) {
            return { isValid: true, errors: [] };
        }

        if (!this.touched()) {
            return { isValid: false, errors: [] };
        }

        return {
            isValid: false,
            errors: [
                {
                    field: 'product',
                    message: this.getValidationError(),
                },
            ],
        };
    }
}

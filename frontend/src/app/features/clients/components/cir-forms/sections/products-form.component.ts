import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormControl } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { Button } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { Subject, of } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';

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
                <div class="flex justify-between items-start mb-4">
                    <h3 class="text-lg font-semibold text-gray-800">{{ selectedProduct()?.productName }}</h3>
                    <p-button
                        type="button"
                        severity="danger"
                        variant="text"
                        size="small"
                        icon="pi pi-times"
                        (click)="removeProduct()"
                        class="ml-2"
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

    searchControl = new FormControl('');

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

    override ngOnInit(): void {
        super.ngOnInit();
        this.loadAllProducts();
        this.setupValidationWatcher();

        if (this.initialData && this.initialData.id) {
            this.selectedProduct.set(this.initialData);
            this.mode.set(ProductFormMode.DISPLAY);
        }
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

    removeProduct(): void {
        this.selectedProduct.set(null);
        this.mode.set(ProductFormMode.SEARCH);
        this.form.reset();
        this.searchControl.setValue('');
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isFormValid());
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
        this.destroy$.next();
        this.destroy$.complete();
    }
}

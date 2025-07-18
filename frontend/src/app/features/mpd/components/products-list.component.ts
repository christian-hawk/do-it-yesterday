import { Component, OnInit, signal, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ContextMenu, ContextMenuModule } from 'primeng/contextmenu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { ToolbarModule } from 'primeng/toolbar';
import { DialogModule } from 'primeng/dialog';
import { MenuItem, MessageService, ConfirmationService } from 'primeng/api';
import { ProductService } from '@/app/core/services/product.service';
import { ProductResponseDto, CreateProductRequestDto, UpdateProductRequestDto } from '@qc/shared/dto';
import { ProductFormComponent } from '../../../shared/components';

@Component({
    selector: 'qc-products-list',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        FormsModule,
        ButtonModule,
        TableModule,
        InputTextModule,
        ContextMenuModule,
        ConfirmDialogModule,
        ToastModule,
        TagModule,
        ToolbarModule,
        DialogModule,
        ProductFormComponent,
    ],
    providers: [MessageService, ConfirmationService],
    template: `
        <p-toast />
        <p-confirmDialog />

        <div class="p-6">
            <p-toolbar styleClass="mb-4">
                <div class="flex flex-wrap gap-2">
                    <p-button
                        label="New Product"
                        icon="pi pi-plus"
                        (click)="openCreateDialog()"
                        severity="success"
                        size="small"
                    />
                </div>
            </p-toolbar>

            <div class="mb-4">
                <span class="p-input-icon-left">
                    <i class="pi pi-search"></i>
                    <input
                        pInputText
                        type="text"
                        placeholder="Search products..."
                        [(ngModel)]="searchTerm"
                        (input)="filterProducts()"
                        class="w-full"
                    />
                </span>
            </div>

            <p-table
                [value]="filteredProducts()"
                [loading]="loading()"
                [paginator]="true"
                [rows]="10"
                [showCurrentPageReport]="true"
                currentPageReportTemplate="Showing {first} to {last} of {totalRecords} products"
                styleClass="p-datatable-sm"
                responsiveLayout="scroll"
                [rowHover]="true"
            >
                <ng-template pTemplate="header">
                    <tr>
                        <th>Product Name</th>
                        <th>Alternate Name</th>
                        <th>Size</th>
                        <th>Dosage Form</th>
                        <th>Schedule</th>
                        <th>Status</th>
                        <th>Updated</th>
                        <th></th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-product>
                    <tr>
                        <td>
                            <div class="font-medium">{{ product.productName }}</div>
                            <div class="text-sm text-gray-500" *ngIf="product.clientProductNumber">
                                {{ product.clientProductNumber }}
                            </div>
                        </td>
                        <td>{{ product.alternateName || '-' }}</td>
                        <td>
                            <span *ngIf="product.size">{{ product.size }} {{ product.sizeUnit }}</span>
                            <span *ngIf="!product.size">-</span>
                        </td>
                        <td>{{ product.dosageForm || '-' }}</td>
                        <td>{{ product.schedule || '-' }}</td>
                        <td>
                            <p-tag
                                [value]="getStatusLabel(product.discontinuationStatus)"
                                [severity]="getStatusSeverity(product.discontinuationStatus)"
                            />
                        </td>
                        <td>{{ product.updatedAt | date: 'short' }}</td>
                        <td>
                            <p-button
                                icon="pi pi-ellipsis-v"
                                variant="text"
                                severity="secondary"
                                size="small"
                                (click)="onContextMenu($event, product)"
                            />
                        </td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td colspan="8" class="text-center p-6">
                            <div *ngIf="loading()">Loading products...</div>
                            <div *ngIf="!loading() && filteredProducts().length === 0">No products found</div>
                        </td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-dialog
            [(visible)]="showCreateDialog"
            [modal]="true"
            [style]="{ width: '70vw' }"
            [draggable]="false"
            [resizable]="false"
            header="Create New Product"
        >
            <div class="p-6">
                <qc-product-form
                    #createForm
                    [initialProduct]="null"
                    [isCreateMode]="true"
                    (validationChange)="onValidationChange($event)"
                />
            </div>
            <div class="flex justify-end gap-2 mt-6 p-6 border-t">
                <p-button
                    severity="secondary"
                    variant="outlined"
                    (click)="closeCreateDialog()"
                    label="Cancel"
                    size="small"
                />
                <p-button
                    severity="primary"
                    (click)="saveProduct()"
                    label="Create Product"
                    size="small"
                    [disabled]="!isFormValid"
                />
            </div>
        </p-dialog>

        <p-dialog
            [(visible)]="showEditDialog"
            [modal]="true"
            [style]="{ width: '70vw' }"
            [draggable]="false"
            [resizable]="false"
            header="Edit Product"
        >
            <div class="p-6">
                <qc-product-form
                    #editForm
                    [initialProduct]="selectedProduct()"
                    [isCreateMode]="false"
                    (validationChange)="onValidationChange($event)"
                />
            </div>
            <div class="flex justify-end gap-2 mt-6 p-6 border-t">
                <p-button
                    severity="secondary"
                    variant="outlined"
                    (click)="closeEditDialog()"
                    label="Cancel"
                    size="small"
                />
                <p-button
                    severity="primary"
                    (click)="updateProduct()"
                    label="Update Product"
                    size="small"
                    [disabled]="!isFormValid"
                />
            </div>
        </p-dialog>

        <p-contextMenu #cm [model]="contextMenuItems" />
    `,
})
export class ProductsListComponent implements OnInit {
    @ViewChild('cm') cm!: ContextMenu;
    @ViewChild('createForm') createForm!: ProductFormComponent;
    @ViewChild('editForm') editForm!: ProductFormComponent;

    private productService = inject(ProductService);
    private messageService = inject(MessageService);
    private confirmationService = inject(ConfirmationService);
    private router = inject(Router);

    products = signal<ProductResponseDto[]>([]);
    filteredProducts = signal<ProductResponseDto[]>([]);
    loading = signal(false);
    selectedProduct = signal<ProductResponseDto | null>(null);

    showCreateDialog = signal(false);
    showEditDialog = signal(false);
    isFormValid = signal(false);

    searchTerm = '';
    contextMenuItems: MenuItem[] = [];

    ngOnInit() {
        this.loadProducts();
    }

    loadProducts() {
        this.loading.set(true);
        this.productService.getAllProducts().subscribe({
            next: (products: ProductResponseDto[]) => {
                this.products.set(products);
                this.filteredProducts.set(products);
                this.loading.set(false);
            },
            error: (error: any) => {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load products',
                });
                this.loading.set(false);
            },
        });
    }

    filterProducts() {
        const filtered = this.products().filter(
            (product) =>
                product.productName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
                (product.alternateName &&
                    product.alternateName.toLowerCase().includes(this.searchTerm.toLowerCase())) ||
                (product.clientProductNumber &&
                    product.clientProductNumber.toLowerCase().includes(this.searchTerm.toLowerCase())),
        );
        this.filteredProducts.set(filtered);
    }

    openCreateDialog() {
        this.showCreateDialog.set(true);
    }

    closeCreateDialog() {
        this.showCreateDialog.set(false);
    }

    openEditDialog(product: ProductResponseDto) {
        this.selectedProduct.set(product);
        this.showEditDialog.set(true);
    }

    closeEditDialog() {
        this.showEditDialog.set(false);
        this.selectedProduct.set(null);
    }

    saveProduct() {
        if (this.createForm && this.createForm.productForm.valid) {
            const productData = this.createForm.getFormValue() as CreateProductRequestDto;
            this.productService.createProduct(productData).subscribe({
                next: (createdProduct: any) => {
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Product created successfully',
                    });

                    // Save any local data (organization roles, testing requirements, etc.)
                    if (this.createForm) {
                        this.createForm.saveLocalDataForProduct(createdProduct.id);
                    }

                    this.loadProducts();
                    this.closeCreateDialog();
                },
                error: (error: any) => {
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to create product',
                    });
                },
            });
        }
    }

    updateProduct() {
        if (this.editForm && this.editForm.productForm.valid && this.selectedProduct()) {
            const productData = this.editForm.getFormValue() as UpdateProductRequestDto;
            this.productService.updateProduct(this.selectedProduct()!.id, productData).subscribe({
                next: () => {
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Product updated successfully',
                    });
                    this.loadProducts();
                    this.closeEditDialog();
                },
                error: (error: any) => {
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to update product',
                    });
                },
            });
        }
    }

    onValidationChange(isValid: boolean) {
        this.isFormValid.set(isValid);
    }

    deleteProduct(product: ProductResponseDto) {
        this.confirmationService.confirm({
            message: `Are you sure you want to delete "${product.productName}"?`,
            header: 'Confirm Delete',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.productService.deleteProduct(product.id).subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Product deleted successfully',
                        });
                        this.loadProducts();
                    },
                    error: (error: any) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to delete product',
                        });
                    },
                });
            },
        });
    }

    onContextMenu(event: Event, product: ProductResponseDto) {
        event.preventDefault();
        this.selectedProduct.set(product);

        this.contextMenuItems = [
            {
                label: 'View Details',
                icon: 'pi pi-eye',
                command: () => this.router.navigate(['/mpd/products', product.id]),
            },
            {
                label: 'Edit',
                icon: 'pi pi-pencil',
                command: () => this.openEditDialog(product),
            },
            {
                label: 'Delete',
                icon: 'pi pi-trash',
                command: () => this.deleteProduct(product),
            },
        ];

        this.cm.show(event);
    }

    getStatusLabel(status: string | undefined): string {
        if (!status) return 'ACTIVE';
        return status.replace('_', ' ');
    }

    getStatusSeverity(status: string | undefined): 'success' | 'info' | 'warning' | 'danger' {
        if (!status || status === 'ACTIVE') return 'success';
        if (status === 'DISCONTINUED') return 'danger';
        if (status === 'ON_HOLD') return 'warning';
        return 'info';
    }
}

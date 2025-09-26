import { Component, OnInit, signal, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ContextMenu, ContextMenuModule } from 'primeng/contextmenu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { ToolbarModule } from 'primeng/toolbar';
import { MenuItem, MessageService, ConfirmationService } from 'primeng/api';
import { ProductService } from '@/app/core/services/product.service';
import { ProductResponseDto } from '@qc/shared/dto';
import { HeaderComponent } from '@/app/shared/components';
import { PermissionsService, CaslAction, RbacSubjects } from '@/app/shared/services';
import { CanAccessDirective } from '@/app/shared/directives';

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
        RouterLink,
        HeaderComponent,
        CanAccessDirective,
    ],
    providers: [MessageService, ConfirmationService],
    template: `
        <qc-header title="Master Product Database">
            <div class="flex gap-4">
                <div *canAccess="'create'" canAccessSubject="'products'">
                    <p-button label="Create New Product" (click)="createNewProduct()" />
                </div>
            </div>
        </qc-header>

        <div class="p-10">
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6">
                    <form [formGroup]="filterForm">
                        <div class="mb-6 flex flex-col md:flex-row gap-4">
                            <div class="flex-1">
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by product name, brand name, or product number..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                    pSize="large"
                                />
                            </div>
                        </div>
                    </form>

                    <p-table
                        [value]="filteredProducts()"
                        [paginator]="true"
                        [rows]="10"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} products"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th>Product</th>
                                <th>Type</th>
                                <th>DIN/NPN</th>
                                <th>Status</th>
                                <th>Last Updated</th>
                                <th></th>
                            </tr>
                        </ng-template>
                        <ng-template pTemplate="body" let-product>
                            <tr>
                                <td>
                                    <a
                                        [routerLink]="['/mpd/products', product.id]"
                                        class="text-lime-600 hover:underline font-medium"
                                    >
                                        {{ product.productName }}
                                    </a>
                                    <div class="text-sm text-gray-500" *ngIf="product.alternateName">
                                        {{ product.alternateName }}
                                    </div>
                                </td>
                                <td [class.text-gray-300]="!product.dosageForm">{{ product.dosageForm || '-' }}</td>
                                <td [class.text-gray-300]="!product.din && !product.npn">
                                    {{ product.din || product.npn || '-' }}
                                </td>
                                <td>
                                    <p-tag
                                        [value]="getStatusLabel(product.discontinuationStatus)"
                                        [severity]="getStatusSeverity(product.discontinuationStatus)"
                                    />
                                </td>
                                <td>{{ formatDate(product.updatedAt) }}</td>
                                <td>
                                    <div class="min-h-[48px] flex items-center justify-end">
                                        <!-- Always show ellipsis button, context menu will filter options -->
                                        <p-button
                                            variant="text"
                                            severity="secondary"
                                            size="small"
                                            (click)="onContextMenu($event, product)"
                                            icon="pi pi-ellipsis-v"
                                        />
                                    </div>
                                </td>
                            </tr>
                        </ng-template>
                    </p-table>
                </div>
            </div>
        </div>

        <p-contextMenu #cm [model]="contextMenuItems" appendTo="body" />
        <p-confirmDialog />
        <p-toast position="bottom-right" />
    `,
})
export class ProductsListComponent implements OnInit {
    @ViewChild('cm') cm!: ContextMenu;

    private productService = inject(ProductService);
    private messageService = inject(MessageService);
    private confirmationService = inject(ConfirmationService);
    private router = inject(Router);
    private fb = inject(FormBuilder);
    private permissionsService = inject(PermissionsService);

    products = signal<ProductResponseDto[]>([]);
    filteredProducts = signal<ProductResponseDto[]>([]);
    loading = signal(false);
    filterForm: FormGroup;
    contextMenuItems: MenuItem[] = [];

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
        });

        this.filterForm.valueChanges.subscribe(() => {
            this.filterProducts();
        });
    }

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
        const searchTerm = this.filterForm.get('searchTerm')?.value?.toLowerCase() || '';

        if (!searchTerm) {
            this.filteredProducts.set(this.products());
            return;
        }

        const filtered = this.products().filter(
            (product) =>
                product.productName.toLowerCase().includes(searchTerm) ||
                (product.alternateName && product.alternateName.toLowerCase().includes(searchTerm)) ||
                (product.clientProductNumber && product.clientProductNumber.toLowerCase().includes(searchTerm)) ||
                (product.din && product.din.toLowerCase().includes(searchTerm)) ||
                (product.npn && product.npn.toLowerCase().includes(searchTerm)),
        );
        this.filteredProducts.set(filtered);
    }

    createNewProduct(): void {
        this.router.navigate(['/mpd/products/new']);
    }

    deleteProduct(product: ProductResponseDto): void {
        this.confirmationService.confirm({
            message: `Are you sure you want to delete "${product.productName}"? This action cannot be undone.`,
            header: 'Confirm Delete',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.productService.deleteProduct(product.id).subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Product Deleted',
                            detail: 'The product has been successfully deleted.',
                        });
                        this.loadProducts();
                    },
                    error: (error: any) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Delete Error',
                            detail: 'Failed to delete the product. Please try again.',
                        });
                        console.error('Delete error:', error);
                    },
                });
            },
        });
    }

    onContextMenu(event: Event, product: ProductResponseDto): void {
        event.preventDefault();
        event.stopPropagation();

        const menuItems: MenuItem[] = [];

        // Always show View option (everyone can read)
        menuItems.push({
            label: 'View',
            icon: 'pi pi-eye',
            command: () => {
                this.router.navigate(['/mpd/products', product.id]);
            },
        });

        // Show Edit option if user can update products
        if (this.permissionsService.can(CaslAction.Update, RbacSubjects.PRODUCTS)) {
            menuItems.push({
                label: 'Edit',
                icon: 'pi pi-pencil',
                command: () => {
                    this.router.navigate(['/mpd/products', product.id, 'edit']);
                },
            });
        }

        // Show Delete option if user can delete products
        if (this.permissionsService.can(CaslAction.Delete, RbacSubjects.PRODUCTS)) {
            menuItems.push({
                label: 'Delete',
                icon: 'pi pi-trash',
                command: () => {
                    this.deleteProduct(product);
                },
            });
        }

        this.contextMenuItems = menuItems;
        this.cm.show(event);
    }

    formatDate(date: string | Date | undefined): string {
        if (!date) return 'Not specified';
        return new Date(date).toLocaleDateString();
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

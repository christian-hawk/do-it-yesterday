import { Component, OnInit, OnDestroy, signal, inject, ViewChild } from '@angular/core';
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
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { MenuItem, MessageService, ConfirmationService } from 'primeng/api';
import { ProductService } from '@/app/core/services/product.service';
import { getProductStatusLabel } from '@qc/shared/enums';
import { MLJobStatusService } from '@/app/core/services/ml-job-status.service';
import { ProductResponseDto } from '@qc/shared/dto';
import { HeaderComponent } from '@/app/shared/components';
import { PermissionsService, CaslAction, RbacSubjects } from '@/app/shared/services';
import { CanAccessDirective } from '@/app/shared/directives';
import { InProcessDocument } from '@/app/shared/types';
import { Subscription, forkJoin } from 'rxjs';
import { Dialog } from '@angular/cdk/dialog';
import { ImportApprovedCarriersDialogComponent } from '@/app/shared/components/dialogs/import-approved-carriers-dialog.component';
import { ImportSampleRequestSummaryDialogComponent } from '@/app/shared/components/dialogs/import-sample-request-summary-dialog.component';
import { STUCK_JOB_WARNING_MS } from '@/app/core/constants/app.constants';


interface ProductWithOrganization extends ProductResponseDto {
    mahOrganizationName?: string;
}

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
        ProgressSpinnerModule,
    ],
    providers: [MessageService, ConfirmationService],
    template: `
        <qc-header title="Master Product Database">
            <div class="flex gap-4">
                <div *canAccess="'create'" canAccessSubject="'products'">
                    <p-button
                        label="Import MPD"
                        icon="pi pi-upload"
                        (click)="importMpd()"
                        severity="secondary"
                        variant="outlined"
                    />
                </div>
                <div *canAccess="'update'" canAccessSubject="'clients'">
                    <p-button
                        label="Import Carriers"
                        icon="pi pi-upload"
                        (click)="importCarriers()"
                        severity="secondary"
                        variant="outlined"
                    />
                </div>
                <div *canAccess="'update'" canAccessSubject="'clients'">
                    <p-button
                        label="Import Sample Request"
                        icon="pi pi-upload"
                        (click)="importSampleRequest()"
                        severity="secondary"
                        variant="outlined"
                    />
                </div>
                <div *canAccess="'create'" canAccessSubject="'products'">
                    <p-button
                        label="Create New Product"
                        icon="pi pi-plus"
                        (click)="createNewProduct()"
                    />
                </div>
            </div>
        </qc-header>

        <!-- In-Process Documents Banner -->
        <div *ngIf="inProcessDocuments().length > 0" class="mx-10 mt-6">
            <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div class="flex items-start gap-3">
                    <i class="pi pi-spin pi-spinner text-blue-600 text-xl mt-1"></i>
                    <div class="flex-1">
                        <h3 class="text-lg font-semibold text-blue-900 mb-2">
                            Processing Documents ({{ inProcessDocuments().length }})
                        </h3>
                        <div class="space-y-2">
                            <div
                                *ngFor="let doc of inProcessDocuments()"
                                class="flex items-center justify-between bg-white rounded p-3 border border-blue-100 transition-all"
                                [class.opacity-50]="cancellingDocumentId() === doc.documentId"
                                [class.blur-sm]="cancellingDocumentId() === doc.documentId"
                            >
                                <div class="flex-1">
                                    <div class="font-medium text-gray-900">
                                        {{ doc.filename }}
                                        <span *ngIf="cancellingDocumentId() === doc.documentId" class="text-red-600 ml-2">(Cancelling...)</span>
                                    </div>
                                    <div class="text-sm text-gray-500 mt-1">
                                        Processing for {{ mlJobStatusService.formatDuration(doc.processingDurationSeconds || 0) }}
                                    </div>
                                    <div *ngIf="isDocumentStuck(doc)" class="text-xs text-orange-700 bg-orange-100 px-2 py-1 rounded mt-1 flex items-center gap-1">
                                        <i class="pi pi-exclamation-triangle"></i>
                                        Job may be stuck - consider canceling
                                    </div>
                                </div>
                                <div class="flex items-center gap-3">
                                    <p-tag
                                        [value]="mlJobStatusService.getStatusLabel(doc.mlJobStatus)"
                                        [severity]="getTagSeverity(doc.mlJobStatus)"
                                        [icon]="mlJobStatusService.getStatusIcon(doc.mlJobStatus)"
                                    />
                                    <p-button
                                        *ngIf="canCancelDocument(doc)"
                                        label="Cancel"
                                        icon="pi pi-times"
                                        severity="danger"
                                        variant="text"
                                        size="small"
                                        [loading]="cancellingDocumentId() === doc.documentId"
                                        (click)="cancelDocument(doc.documentId)"
                                        pTooltip="Cancel Processing"
                                    />
                                    <p-button
                                        icon="pi pi-refresh"
                                        variant="text"
                                        size="small"
                                        [loading]="syncingDocumentId() === doc.documentId"
                                        (click)="syncDocumentStatus(doc.documentId)"
                                        pTooltip="Sync Status"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="p-10">
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6">
                    <form [formGroup]="filterForm">
                        <div class="mb-6 flex flex-col md:flex-row gap-4">
                            <div class="flex-1 relative">
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by product name, product number, or organization..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                    pSize="large"
                                />
                                <i
                                    *ngIf="loading()"
                                    class="pi pi-spin pi-spinner absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                                ></i>
                            </div>
                        </div>
                    </form>

                    <p-table
                        [value]="products()"
                        [paginator]="true"
                        [rows]="rowsPerPage"
                        [totalRecords]="totalRecords()"
                        [lazy]="true"
                        (onLazyLoad)="onLazyLoad($event)"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} products"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="productName" style="width: 25%">
                                    Product
                                    <p-sortIcon field="productName" />
                                </th>
                                <th pSortableColumn="mahOrganizationName" style="width: 20%">
                                    Organization (MAH)
                                    <p-sortIcon field="mahOrganizationName" />
                                </th>
                                <th pSortableColumn="dosageForm" style="width: 12%">
                                    Type
                                    <p-sortIcon field="dosageForm" />
                                </th>
                                <th pSortableColumn="din" style="width: 12%">
                                    DIN/NPN
                                    <p-sortIcon field="din" />
                                </th>
                                <th pSortableColumn="discontinuationStatus" style="width: 10%">
                                    Status
                                    <p-sortIcon field="discontinuationStatus" />
                                </th>
                                <th pSortableColumn="updatedAt" style="width: 13%">
                                    Last Updated
                                    <p-sortIcon field="updatedAt" />
                                </th>
                                <th style="width: 8%"></th>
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
                                <td [class.text-gray-300]="!product.mahOrganizationName">
                                    {{ product.mahOrganizationName || '-' }}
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
export class ProductsListComponent implements OnInit, OnDestroy {
    @ViewChild('cm') cm!: ContextMenu;

    private productService = inject(ProductService);
    protected mlJobStatusService = inject(MLJobStatusService);
    private messageService = inject(MessageService);
    private confirmationService = inject(ConfirmationService);
    private router = inject(Router);
    private fb = inject(FormBuilder);
    private permissionsService = inject(PermissionsService);
    private dialog = inject(Dialog);

    products = signal<ProductWithOrganization[]>([]);
    inProcessDocuments = signal<InProcessDocument[]>([]);
    syncingDocumentId = signal<string | null>(null);
    cancellingDocumentId = signal<string | null>(null);
    loading = signal(false);
    filterForm: FormGroup;
    contextMenuItems: MenuItem[] = [];
    totalRecords = signal(0);
    currentPage = signal(1);
    rowsPerPage = 10;
    currentSortField: string = 'productName';
    currentSortOrder: 'ASC' | 'DESC' = 'ASC';

    private pollingSubscription?: Subscription;
    private statusChangeSubscription?: Subscription;
    private searchDebounceTimer?: any;

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
        });

        this.filterForm.valueChanges.subscribe(() => {
            // Debounce search to avoid too many API calls
            if (this.searchDebounceTimer) {
                clearTimeout(this.searchDebounceTimer);
            }
            this.searchDebounceTimer = setTimeout(() => {
                this.currentPage.set(1);
                this.loadProducts();
            }, 300);
        });
    }

    ngOnInit() {
        this.loadProducts();
        this.startPollingForInProcessDocuments();
        this.subscribeToStatusChanges();
    }

    ngOnDestroy(): void {
        this.stopPolling();
        this.statusChangeSubscription?.unsubscribe();
    }

    private startPollingForInProcessDocuments(): void {
        this.pollingSubscription = this.mlJobStatusService
            .startPollingMany([
                () => this.mlJobStatusService.getInProcessDocuments('MPD'),
                () => this.mlJobStatusService.getApprovedCarrierInProcessDocuments(),
                () => this.mlJobStatusService.getSampleRequestSummaryInProcessDocuments(),
            ])
            .subscribe({
                next: (documents) => {
                    this.inProcessDocuments.set(documents);
                },
                error: (error) => {
                    console.error('Error polling for in-process documents:', error);
                }
            });
    }

    private stopPolling(): void {
        this.mlJobStatusService.stopPolling();
        this.pollingSubscription?.unsubscribe();
    }

    private subscribeToStatusChanges(): void {
        this.statusChangeSubscription = this.mlJobStatusService.onDocumentStatusChanged$.subscribe({
            next: ({ documentId, status }) => {
                if (status.mlJobStatus === 'COMPLETED') {
                    // Reload products to show the newly imported products
                    this.loadProducts();
                }
            }
        });
    }

    syncDocumentStatus(documentId: string): void {
        this.syncingDocumentId.set(documentId);
        const doc = this.inProcessDocuments().find((d) => d.documentId === documentId);
        const sync$ = doc?.entityType === 'APPROVED_CARRIER'
            ? this.mlJobStatusService.syncApprovedCarrierDocumentStatus(documentId)
            : this.mlJobStatusService.syncDocumentStatus(documentId, 'MPD');

        sync$.subscribe({
            next: (status) => {
                this.syncingDocumentId.set(null);
                this.messageService.add({
                    severity: 'info',
                    summary: 'Status Updated',
                    detail: `Document status: ${this.mlJobStatusService.getStatusLabel(status.mlJobStatus)}`,
                    life: 3000,
                });

                // If terminal state, refresh the products list
                if (this.mlJobStatusService.isTerminal(status.mlJobStatus)) {
                    this.loadProducts();
                }
            },
            error: (error) => {
                this.syncingDocumentId.set(null);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Sync Failed',
                    detail: 'Failed to sync document status. Please try again.',
                    life: 5000,
                });
                console.error('Error syncing document status:', error);
            }
        });
    }

    canCancelDocument(doc: InProcessDocument): boolean {
        return doc.mlJobStatus === 'PENDING' || doc.mlJobStatus === 'RUNNING';
    }

    isDocumentStuck(doc: InProcessDocument): boolean {
        if (!doc.mlProcessingStartedAt) return false;
        const processingStartTime = new Date(doc.mlProcessingStartedAt).getTime();
        const elapsedMs = Date.now() - processingStartTime;
        return elapsedMs > STUCK_JOB_WARNING_MS;
    }

    cancelDocument(documentId: string): void {
        this.cancellingDocumentId.set(documentId);
        this.mlJobStatusService.cancelMLJob(documentId, 'MPD').subscribe({
            next: () => {
                this.cancellingDocumentId.set(null);
                this.messageService.add({
                    severity: 'success',
                    summary: 'Cancelled',
                    detail: 'Document processing cancelled successfully',
                    life: 3000,
                });

                // Immediately remove the document from the in-process list
                const currentDocs = this.inProcessDocuments();
                this.inProcessDocuments.set(currentDocs.filter(d => d.documentId !== documentId));

                // Refresh the products list to update the UI
                this.loadProducts();
            },
            error: (error) => {
                this.cancellingDocumentId.set(null);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Cancel Failed',
                    detail: error?.error?.message || 'Failed to cancel document processing',
                    life: 5000,
                });
                console.error('Error cancelling document:', error);
            }
        });
    }

    getTagSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast' | undefined {
        switch (status) {
            case 'PENDING':
                return 'info';
            case 'RUNNING':
                return 'warn';
            case 'COMPLETED':
                return 'success';
            case 'FAILED':
            case 'REJECTED':
                return 'danger';
            default:
                return 'secondary';
        }
    }

    loadProducts() {
        this.loading.set(true);
        const searchTerm = this.filterForm.get('searchTerm')?.value || '';

        this.productService
            .searchProducts(
                searchTerm,
                this.currentPage(),
                this.rowsPerPage,
                this.currentSortField,
                this.currentSortOrder
            )
            .subscribe({
                next: (response) => {
                    const products = response.items;
                    this.totalRecords.set(response.meta.totalCount || 0);

                    // Map products to include organization name from the mahOrganization relation
                    // The backend now returns this data via LEFT JOIN, so no additional API calls needed
                    const productsWithOrg: ProductWithOrganization[] = products.map(product => ({
                        ...product,
                        mahOrganizationName: product.mahOrganization?.organizationName
                    }));

                    this.products.set(productsWithOrg);
                    this.loading.set(false);
                },
                error: (error: any) => {
                    console.error('Error loading products:', error);
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to load products',
                    });
                    this.loading.set(false);
                },
            });
    }

    onLazyLoad(event: any): void {
        // Handle pagination
        if (event.first !== undefined && event.rows !== undefined) {
            const newPage = Math.floor(event.first / event.rows) + 1;
            this.currentPage.set(newPage);
            this.rowsPerPage = event.rows;
        }

        // Handle sorting
        if (event.sortField) {
            this.currentSortField = event.sortField;
            this.currentSortOrder = event.sortOrder === 1 ? 'ASC' : 'DESC';
        }

        this.loadProducts();
    }

    createNewProduct(): void {
        this.router.navigate(['/mpd/products/new']);
    }

    importMpd(): void {
        this.router.navigate(['/mpd/import']);
    }

    importCarriers(): void {
        const ref = this.dialog.open(ImportApprovedCarriersDialogComponent, {
            panelClass: ['custom-dialog-panel'],
            backdropClass: ['custom-dialog-backdrop', 'cdk-overlay-dark-backdrop'],
            disableClose: false,
            width: 'auto',
            maxWidth: '90vw',
        });

        ref.closed.subscribe({
            next: (result) => {
                if (result) {
                    this.messageService.add({
                        severity: 'info',
                        summary: 'Processing Started',
                        detail: 'Carrier document is being processed. You can track progress in the banner above.',
                        life: 5000,
                    });

                    // Force an immediate refresh so the banner appears without waiting for the next poll tick.
                    forkJoin([
                        this.mlJobStatusService.getInProcessDocuments('MPD'),
                        this.mlJobStatusService.getApprovedCarrierInProcessDocuments(),
                        this.mlJobStatusService.getSampleRequestSummaryInProcessDocuments(),
                    ]).subscribe({
                        next: ([mpdDocs, carrierDocs, sampleDocs]) => {
                            const byId = new Map<string, InProcessDocument>();
                            for (const d of [...mpdDocs, ...carrierDocs, ...sampleDocs]) {
                                byId.set(d.documentId, d);
                            }
                            this.inProcessDocuments.set(Array.from(byId.values()));
                        },
                        error: (error) => {
                            console.error('Error refreshing in-process documents:', error);
                        },
                    });
                }
            },
        });
    }

    importSampleRequest(): void {
        const ref = this.dialog.open(ImportSampleRequestSummaryDialogComponent, {
            panelClass: ['custom-dialog-panel'],
            backdropClass: ['custom-dialog-backdrop', 'cdk-overlay-dark-backdrop'],
            disableClose: false,
            width: 'auto',
            maxWidth: '90vw',
        });

        ref.closed.subscribe({
            next: (result) => {
                if (result) {
                    this.messageService.add({
                        severity: 'info',
                        summary: 'Processing Started',
                        detail: 'Sample request summary is being processed. You can track progress in the banner above.',
                        life: 5000,
                    });

                    // Force an immediate refresh so the banner appears without waiting for the next poll tick.
                    forkJoin([
                        this.mlJobStatusService.getInProcessDocuments('MPD'),
                        this.mlJobStatusService.getApprovedCarrierInProcessDocuments(),
                        this.mlJobStatusService.getSampleRequestSummaryInProcessDocuments(),
                    ]).subscribe({
                        next: ([mpdDocs, carrierDocs, sampleDocs]) => {
                            const byId = new Map<string, InProcessDocument>();
                            for (const d of [...mpdDocs, ...carrierDocs, ...sampleDocs]) {
                                byId.set(d.documentId, d);
                            }
                            this.inProcessDocuments.set(Array.from(byId.values()));
                        },
                        error: (error) => {
                            console.error('Error refreshing in-process documents:', error);
                        },
                    });
                }
            },
        });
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
        return getProductStatusLabel(status);
    }

    getStatusSeverity(status: string | undefined): 'success' | 'info' | 'warning' | 'danger' {
        if (status === 'ACTIVE') return 'success';
        if (status === 'DISCONTINUED') return 'danger';
        if (status === 'ON_HOLD') return 'warning';
        return 'info';
    }
}

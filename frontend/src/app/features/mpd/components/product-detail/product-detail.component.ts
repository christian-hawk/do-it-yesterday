import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { forkJoin, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { CanAccessDirective } from '@/app/shared/directives';
import { ProductService } from '@/app/core/services/product.service';
import { MLJobStatusService } from '@/app/core/services/ml-job-status.service';
import { ProductTestingRequirementsService } from '@/app/core/services/product-testing-requirements.service';
import { ProductSampleRequirementsService } from '@/app/core/services/product-sample-requirements.service';
import { SpecificationsService } from '@/app/core/services/specifications.service';
import { PackagingComponentsService } from '@/app/core/services/packaging-components.service';
import { BatchRecordsService } from '@/app/core/services/batch-records.service';
import { DeviationsService } from '@/app/core/services/deviations.service';
import { ChangeControlFormsService } from '@/app/core/services/change-control-forms.service';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { HeaderComponent } from '@/app/shared/components';
import { InProcessDocument } from '@/app/shared/types';
import { ProductInformationSectionComponent } from './product-information-section.component';
import { ProductSpecificationsSectionComponent } from './product-specifications-section.component';
import { ProductRegulatorySectionComponent } from './product-regulatory-section.component';
import { ProductStatisticsSidebarComponent } from './product-statistics-sidebar.component';
import { ProductTimestampsSidebarComponent } from './product-timestamps-sidebar.component';
import { TabNavigationComponent } from './tab-navigation.component';
import { ProductOrganizationsTabComponent } from './product-organizations-tab.component';
import { ProductTestingRequirementsTabComponent } from './product-testing-requirements-tab.component';
import { ProductSampleRequirementsTabComponent } from './product-sample-requirements-tab.component';
import { ProductPackagingTabComponent } from './product-packaging-tab.component';
import { ProductBatchRecordsTabComponent } from './product-batch-records-tab.component';
import { ProductDeviationsTabComponent } from './product-deviations-tab.component';
import { ProductSpecificationsTabComponent } from './product-specifications-tab.component';
import { ProductChangeControlTabComponent } from './product-change-control-tab.component';
import { ProductVersionHistoryComponent } from '../product-version-history.component';
import { ProductApprovedCarriersTabComponent } from './product-approved-carriers-tab.component';
import { ProductResponseDto } from '@qc/shared/dto';
import { HttpClient } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';
import { Dialog } from '@angular/cdk/dialog';
import { ImportFinishedProductSpecificationsDialogComponent } from '@/app/shared/components/dialogs/import-finished-product-specifications-dialog.component';
import { ReviewPendingTestingRequirementsDialogComponent } from '@/app/shared/components/dialogs/review-pending-testing-requirements-dialog.component';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { Subscription, interval } from 'rxjs';
import { switchMap } from 'rxjs/operators';

@Component({
    selector: 'qc-product-detail',
    standalone: true,
    imports: [
        HeaderComponent,
        CommonModule,
        RouterLink,
        Button,
        TagModule,
        TooltipModule,
        ProductInformationSectionComponent,
        ProductSpecificationsSectionComponent,
        ProductRegulatorySectionComponent,
        ProductStatisticsSidebarComponent,
        ProductTimestampsSidebarComponent,
        TabNavigationComponent,
        ProductOrganizationsTabComponent,
        ProductTestingRequirementsTabComponent,
        ProductSampleRequirementsTabComponent,
        ProductPackagingTabComponent,
        ProductBatchRecordsTabComponent,
        ProductDeviationsTabComponent,
        ProductSpecificationsTabComponent,
        ProductChangeControlTabComponent,
        ProductVersionHistoryComponent,
        ProductApprovedCarriersTabComponent,
        CanAccessDirective,
    ],
    template: `
        <qc-header [title]="getHeaderTitle()">
            <div class="flex gap-4">
                <div *canAccess="'update'" canAccessSubject="'products'">
                    <p-button [routerLink]="['/mpd/products', productId(), 'edit']"> Edit Product </p-button>
                </div>
                <div *canAccess="'update'" canAccessSubject="'products'">
                    <p-button
                        label="Import specifications"
                        icon="pi pi-upload"
                        severity="secondary"
                        variant="outlined"
                        (click)="importSpecifications()"
                    />
                </div>
            </div>
        </qc-header>

        <!-- Pending Testing Requirements Banner -->
        <div *ngIf="pendingTestingRequirementsCount() > 0" class="mx-10 mt-6">
            <div class="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div class="flex items-center justify-between">
                    <div class="flex items-start gap-3">
                        <i class="pi pi-exclamation-triangle text-amber-600 text-xl mt-0.5"></i>
                        <div>
                            <h3 class="text-base font-semibold text-amber-900">
                                {{ pendingTestingRequirementsCount() }} Pending Test Specifications{{ pendingTestingRequirementsCount() > 1 ? 's' : '' }}
                            </h3>
                            <p class="text-sm text-amber-700 mt-1">
                                Extracted specifications need your review before they are applied.
                            </p>
                        </div>
                    </div>
                    <p-button
                        label="Review Specifications"
                        icon="pi pi-eye"
                        severity="warn"
                        (onClick)="openReviewPendingDialog()"
                    />
                </div>
            </div>
        </div>

        <!-- In-Process Documents Banner (Import specifications) -->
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
                                class="flex items-center justify-between bg-white rounded p-3 border border-blue-100"
                            >
                                <div class="flex-1">
                                    <div class="font-medium text-gray-900">{{ doc.filename }}</div>
                                    <div class="text-sm text-gray-500 mt-1">
                                        Processing for {{ mlJobStatusService.formatDuration(doc.processingDurationSeconds || 0) }}
                                    </div>
                                </div>
                                <div class="flex items-center gap-3">
                                    <p-tag
                                        [value]="mlJobStatusService.getStatusLabel(doc.mlJobStatus)"
                                        [severity]="getTagSeverity(doc.mlJobStatus)"
                                        [icon]="mlJobStatusService.getStatusIcon(doc.mlJobStatus)"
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

        <div class="p-10" *ngIf="product() as productData">
            <div class="grid grid-cols-1 xl:grid-cols-3 gap-8">
                <div class="xl:col-span-2">
                    <qc-product-information-section [product]="productData"></qc-product-information-section>
                    <qc-product-specifications-section [product]="productData"></qc-product-specifications-section>
                    <qc-product-regulatory-section [product]="productData"></qc-product-regulatory-section>
                </div>

                <div class="xl:col-span-1">
                    <qc-product-statistics-sidebar [statistics]="statistics()" [isLoading]="loadingStatistics()">
                    </qc-product-statistics-sidebar>
                    <qc-product-timestamps-sidebar [product]="productData"></qc-product-timestamps-sidebar>
                </div>
            </div>

            <div class="mt-8">
                <div class="overflow-x-auto thin-gray-scrollbar">
                    <qc-tab-navigation [tabs]="tabs" [activeTab]="activeTab()" (tabChange)="onTabChange($event)">
                    </qc-tab-navigation>
                </div>

                <div class="mt-6">
                    <qc-product-organizations-tab *ngIf="activeTab() === 'organizations'" [productId]="productId()">
                    </qc-product-organizations-tab>

                    <qc-product-testing-requirements-tab *ngIf="activeTab() === 'testing'" [productId]="productId()">
                    </qc-product-testing-requirements-tab>

                    <qc-product-sample-requirements-tab *ngIf="activeTab() === 'samples'" [productId]="productId()">
                    </qc-product-sample-requirements-tab>

                    <qc-product-packaging-tab *ngIf="activeTab() === 'masterLabelsAndInserts'" [productId]="productId()">
                    </qc-product-packaging-tab>

                    <qc-product-batch-records-tab *ngIf="activeTab() === 'batches'" [productId]="productId()">
                    </qc-product-batch-records-tab>

                    <qc-product-deviations-tab *ngIf="activeTab() === 'deviations'" [productId]="productId()">
                    </qc-product-deviations-tab>

                    <qc-product-specifications-tab *ngIf="activeTab() === 'masterDocumentAndSpecifications'" [productId]="productId()">
                    </qc-product-specifications-tab>

                    <qc-product-change-control-tab *ngIf="activeTab() === 'changes'" [productId]="productId()">
                    </qc-product-change-control-tab>

                    <qc-product-version-history
                        *ngIf="activeTab() === 'history'"
                        [productId]="productId()"
                        [versionHistory]="versionHistory()"
                        [loadingVersionHistory]="loadingVersionHistory()"
                    >
                    </qc-product-version-history>

                    <qc-product-approved-carriers-tab *ngIf="activeTab() === 'approvedCarriers'" [productId]="productId()">
                    </qc-product-approved-carriers-tab>
                </div>
            </div>
        </div>
    `,
})
export class ProductDetailComponent implements OnInit, OnDestroy {
    product = signal<ProductResponseDto | null>(null);
    loadingMainProduct = signal<boolean>(false);
    inProcessDocuments = signal<InProcessDocument[]>([]);
    syncingDocumentId = signal<string | null>(null);
    pendingTestingRequirementsCount = signal<number>(0);

    statistics = signal<{
        organizations: number;
        testingRequirements: number;
        sampleRequirements: number;
        packagingComponents: number;
        batchRecords: number;
        deviations: number;
        specifications: number;
        changeControlForms: number;
    }>({
        organizations: 0,
        testingRequirements: 0,
        sampleRequirements: 0,
        packagingComponents: 0,
        batchRecords: 0,
        deviations: 0,
        specifications: 0,
        changeControlForms: 0,
    });
    loadingStatistics = signal<boolean>(false);

    versionHistory = signal<any[]>([]);
    loadingVersionHistory = signal<boolean>(false);

    productId = signal<string>('');
    activeTab = signal<string>('organizations');

    tabs = [
        { id: 'organizations', label: 'Organizations' },
        { id: 'testing', label: 'Testing Requirements' },
        { id: 'samples', label: 'Sample Request Summary' },
        { id: 'masterLabelsAndInserts', label: 'Master Labels and Inserts' },
        { id: 'batches', label: 'Batch Records' },
        { id: 'deviations', label: 'Deviations' },
        { id: 'masterDocumentAndSpecifications', label: 'Master Document and Specifications' },
        { id: 'changes', label: 'Change Control' },
        { id: 'approvedCarriers', label: 'Approved Carriers' },
        { id: 'history', label: 'Version History' },
    ];

    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private productService = inject(ProductService);
    protected mlJobStatusService = inject(MLJobStatusService);
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private sampleRequirementsService = inject(ProductSampleRequirementsService);
    private specificationsService = inject(SpecificationsService);
    private packagingComponentsService = inject(PackagingComponentsService);
    private batchRecordsService = inject(BatchRecordsService);
    private deviationsService = inject(DeviationsService);
    private changeControlFormsService = inject(ChangeControlFormsService);
    private clientRecordsService = inject(ClientRecordsService);
    private http = inject(HttpClient);
    private dialog = inject(Dialog);

    private pollingSubscription?: Subscription;
    private pendingPollingSubscription?: Subscription;

    ngOnInit(): void {
        this.route.paramMap.subscribe((params) => {
            const id = params.get('id');
            if (id) {
                this.productId.set(id);
                this.loadProduct(id);
                this.loadStatistics(id);
                this.startPollingForInProcessDocuments();
                this.startPollingForPendingRequirements();
            }
        });

        this.route.queryParamMap.subscribe((params) => {
            const tab = params.get('tab');
            if (tab && this.tabs.find((t) => t.id === tab)) {
                this.activeTab.set(tab);
            }
        });
    }

    ngOnDestroy(): void {
        this.stopPolling();
        this.pendingPollingSubscription?.unsubscribe();
    }

    private startPollingForInProcessDocuments(): void {
        this.stopPolling();

        this.pollingSubscription = this.mlJobStatusService
            .startPollingMany([() => this.mlJobStatusService.getFinishedProductSpecificationInProcessDocuments()])
            .subscribe({
                next: (documents) => {
                    const filtered = documents.filter(
                        (d) => d.entityType === 'FINISHED_PRODUCT_SPECIFICATION' && d.entityId === this.productId(),
                    );
                    this.inProcessDocuments.set(filtered);
                },
                error: (error) => {
                    console.error('Error polling for in-process documents:', error);
                },
            });
    }

    private stopPolling(): void {
        this.mlJobStatusService.stopPolling();
        this.pollingSubscription?.unsubscribe();
        this.pollingSubscription = undefined;
    }

    syncDocumentStatus(documentId: string): void {
        this.syncingDocumentId.set(documentId);

        this.mlJobStatusService.syncFinishedProductSpecificationDocumentStatus(documentId).subscribe({
            next: () => {
                this.syncingDocumentId.set(null);
                this.refreshInProcessDocuments();
            },
            error: (error) => {
                this.syncingDocumentId.set(null);
                console.error('Error syncing document status:', error);
            },
        });
    }

    private refreshInProcessDocuments(): void {
        this.mlJobStatusService.getFinishedProductSpecificationInProcessDocuments().subscribe({
            next: (documents) => {
                const filtered = documents.filter(
                    (d) => d.entityType === 'FINISHED_PRODUCT_SPECIFICATION' && d.entityId === this.productId(),
                );
                this.inProcessDocuments.set(filtered);
            },
            error: (error) => {
                console.error('Error refreshing in-process documents:', error);
            },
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

    private loadProduct(id: string): void {
        this.loadingMainProduct.set(true);
        this.productService.getProduct(id).subscribe({
            next: (product) => {
                this.product.set(product);
                this.loadingMainProduct.set(false);
            },
            error: (error) => {
                console.error('Error loading product:', error);
                this.loadingMainProduct.set(false);
            },
        });
    }

    private loadStatistics(id: string): void {
        this.loadingStatistics.set(true);
        this.loadingVersionHistory.set(true);

        forkJoin({
            organizations: this.clientRecordsService.getProductOrganizationRoles(id).pipe(
                map((roles) => (Array.isArray(roles) ? roles.length : 0)),
                catchError(() => of(0)),
            ),
            testingRequirements: this.testingRequirementsService.getByProductId(id).pipe(
                map((requirements) => (Array.isArray(requirements) ? requirements.length : 0)),
                catchError(() => of(0)),
            ),
            sampleRequirements: this.sampleRequirementsService.getByProductId(id).pipe(
                map((requirements) => (Array.isArray(requirements) ? requirements.length : 0)),
                catchError(() => of(0)),
            ),
            packagingComponents: this.packagingComponentsService.getByProductId(id).pipe(
                map((components) => (Array.isArray(components) ? components.length : 0)),
                catchError(() => of(0)),
            ),
            batchRecords: this.batchRecordsService.getByProductId(id).pipe(
                map((records) => (Array.isArray(records) ? records.length : 0)),
                catchError(() => of(0)),
            ),
            deviations: this.deviationsService.getByProductId(id).pipe(
                map((deviations) => (Array.isArray(deviations) ? deviations.length : 0)),
                catchError(() => of(0)),
            ),
            specifications: this.specificationsService.getByProductId(id).pipe(
                map((specs) => (Array.isArray(specs) ? specs.length : 0)),
                catchError(() => of(0)),
            ),
            changeControlForms: this.changeControlFormsService.getByProductId(id).pipe(
                map((forms) => (Array.isArray(forms) ? forms.length : 0)),
                catchError(() => of(0)),
            ),
            versionHistory: this.http.get<any>(`${APP_CONFIG.apiUrl}/products/${id}/versions`).pipe(
                map((response) => {
                    const versionsData = response?.data || response;
                    return Array.isArray(versionsData) ? versionsData : [];
                }),
                catchError(() => of([])),
            ),
        }).subscribe({
            next: (results) => {
                this.statistics.set({
                    organizations: results.organizations,
                    testingRequirements: results.testingRequirements,
                    sampleRequirements: results.sampleRequirements,
                    packagingComponents: results.packagingComponents,
                    batchRecords: results.batchRecords,
                    deviations: results.deviations,
                    specifications: results.specifications,
                    changeControlForms: results.changeControlForms,
                });
                this.versionHistory.set(results.versionHistory);
                this.loadingStatistics.set(false);
                this.loadingVersionHistory.set(false);
            },
            error: (error) => {
                console.error('Error loading statistics:', error);
                this.loadingStatistics.set(false);
                this.loadingVersionHistory.set(false);
            },
        });
    }

    getHeaderTitle(): string {
        return `Product Details - ${this.product()?.productName || 'Loading...'}`;
    }

    private startPollingForPendingRequirements(): void {
        this.pendingPollingSubscription?.unsubscribe();
        this.refreshPendingCount();
        this.pendingPollingSubscription = interval(15000)
            .pipe(
                switchMap(() => this.testingRequirementsService.getPendingCount(this.productId())),
                catchError(() => of(0)),
            )
            .subscribe((count) => {
                this.pendingTestingRequirementsCount.set(count);
            });
    }

    private refreshPendingCount(): void {
        this.testingRequirementsService.getPendingCount(this.productId()).subscribe({
            next: (count) => this.pendingTestingRequirementsCount.set(count),
            error: () => { },
        });
    }

    openReviewPendingDialog(): void {
        const ref = this.dialog.open(ReviewPendingTestingRequirementsDialogComponent, {
            data: { productId: this.productId() },
            panelClass: ['custom-dialog-panel'],
            backdropClass: ['custom-dialog-backdrop', 'cdk-overlay-dark-backdrop'],
            disableClose: false,
            width: 'auto',
            maxWidth: '90vw',
        });

        ref.closed.subscribe({
            next: (result) => {
                if (result) {
                    this.refreshPendingCount();
                    this.loadProduct(this.productId());
                    this.loadStatistics(this.productId());
                }
            },
        });
    }

    importSpecifications(): void {
        const ref = this.dialog.open(ImportFinishedProductSpecificationsDialogComponent, {
            data: { productId: this.productId() },
            panelClass: ['custom-dialog-panel'],
            backdropClass: ['custom-dialog-backdrop', 'cdk-overlay-dark-backdrop'],
            disableClose: false,
            width: 'auto',
            maxWidth: '90vw',
        });

        ref.closed.subscribe({
            next: (result) => {
                if (result) {
                    this.refreshInProcessDocuments();
                }
            },
        });
    }

    onTabChange(tab: string): void {
        this.activeTab.set(tab);
        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { tab },
            queryParamsHandling: 'merge',
        });
    }

}

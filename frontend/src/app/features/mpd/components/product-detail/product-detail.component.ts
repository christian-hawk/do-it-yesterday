import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { forkJoin, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { CanAccessDirective } from '@/app/shared/directives';
import { ProductService } from '@/app/core/services/product.service';
import { ProductTestingRequirementsService } from '@/app/core/services/product-testing-requirements.service';
import { ProductSampleRequirementsService } from '@/app/core/services/product-sample-requirements.service';
import { SpecificationsService } from '@/app/core/services/specifications.service';
import { PackagingComponentsService } from '@/app/core/services/packaging-components.service';
import { BatchRecordsService } from '@/app/core/services/batch-records.service';
import { DeviationsService } from '@/app/core/services/deviations.service';
import { ChangeControlFormsService } from '@/app/core/services/change-control-forms.service';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { HeaderComponent } from '@/app/shared/components';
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
import { ProductResponseDto } from '@qc/shared/dto';
import { HttpClient } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';

@Component({
    selector: 'qc-product-detail',
    standalone: true,
    imports: [
        HeaderComponent,
        CommonModule,
        RouterLink,
        Button,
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
        CanAccessDirective,
    ],
    template: `
        <qc-header [title]="getHeaderTitle()">
            <div class="flex gap-4">
                <div *canAccess="'update'" canAccessSubject="'products'">
                    <p-button [routerLink]="['/mpd/products', productId(), 'edit']"> Edit Product </p-button>
                </div>
            </div>
        </qc-header>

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
                <qc-tab-navigation [tabs]="tabs" [activeTab]="activeTab()" (tabChange)="onTabChange($event)">
                </qc-tab-navigation>

                <div class="mt-6">
                    <qc-product-organizations-tab *ngIf="activeTab() === 'organizations'" [productId]="productId()">
                    </qc-product-organizations-tab>

                    <qc-product-testing-requirements-tab *ngIf="activeTab() === 'testing'" [productId]="productId()">
                    </qc-product-testing-requirements-tab>

                    <qc-product-sample-requirements-tab *ngIf="activeTab() === 'samples'" [productId]="productId()">
                    </qc-product-sample-requirements-tab>

                    <qc-product-packaging-tab *ngIf="activeTab() === 'packaging'" [productId]="productId()">
                    </qc-product-packaging-tab>

                    <qc-product-batch-records-tab *ngIf="activeTab() === 'batches'" [productId]="productId()">
                    </qc-product-batch-records-tab>

                    <qc-product-deviations-tab *ngIf="activeTab() === 'deviations'" [productId]="productId()">
                    </qc-product-deviations-tab>

                    <qc-product-specifications-tab *ngIf="activeTab() === 'specifications'" [productId]="productId()">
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
                </div>
            </div>
        </div>
    `,
})
export class ProductDetailComponent implements OnInit {
    product = signal<ProductResponseDto | null>(null);
    loadingMainProduct = signal<boolean>(false);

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
        { id: 'packaging', label: 'Packaging' },
        { id: 'batches', label: 'Batch Records' },
        { id: 'deviations', label: 'Deviations' },
        { id: 'specifications', label: 'Specifications' },
        { id: 'changes', label: 'Change Control' },
        { id: 'history', label: 'Version History' },
    ];

    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private productService = inject(ProductService);
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private sampleRequirementsService = inject(ProductSampleRequirementsService);
    private specificationsService = inject(SpecificationsService);
    private packagingComponentsService = inject(PackagingComponentsService);
    private batchRecordsService = inject(BatchRecordsService);
    private deviationsService = inject(DeviationsService);
    private changeControlFormsService = inject(ChangeControlFormsService);
    private clientRecordsService = inject(ClientRecordsService);
    private http = inject(HttpClient);

    ngOnInit(): void {
        this.route.paramMap.subscribe((params) => {
            const id = params.get('id');
            if (id) {
                this.productId.set(id);
                this.loadProduct(id);
                this.loadStatistics(id);
            }
        });

        this.route.queryParamMap.subscribe((params) => {
            const tab = params.get('tab');
            if (tab && this.tabs.find((t) => t.id === tab)) {
                this.activeTab.set(tab);
            }
        });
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

    onTabChange(tab: string): void {
        this.activeTab.set(tab);
        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { tab },
            queryParamsHandling: 'merge',
        });
    }

}

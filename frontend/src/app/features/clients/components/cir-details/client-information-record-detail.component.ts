import { HeaderComponent } from '@/app/shared/components';
import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import { ContactService } from '../../../../core/services/contact.service';
import { OrganizationService } from '../../../../core/services/organization.service';
import { ProductService } from '../../../../core/services/product.service';
import { ClientInformationSectionComponent } from './client-information-section.component';
import { RecordStatisticsSidebarComponent } from './record-statistics-sidebar.component';
import { RecordTimestampsSidebarComponent } from './record-timestamps-sidebar.component';
import { DocumentApprovalsSidebarComponent } from './document-approvals-sidebar.component';
import { TabNavigationComponent } from './tab-navigation.component';
import { ProductsTabComponent } from './products-tab.component';
import { ContactsTabComponent } from './contacts-tab.component';
import { WarehouseTabComponent } from './warehouse-tab.component';
import { ProcessConfigsTabComponent } from './process-configs-tab.component';
import { CirVersionHistoryComponent } from '../cir-version-history.component';
import { LabellerPackagerTabComponent } from './labeller-packager-tab.component';
import { FabricatorManufacturerTabComponent } from './fabricator-manufacturer-tab.component';
import { MahClientTabComponent } from './mah-client-tab.component';
import { WholesalerRetailerTabComponent } from './wholesaler-retailer-tab.component';
import { TesterTabComponent } from './tester-tab.component';
import { Warehouse3plTabComponent } from './warehouse-3pl-tab.component';
import { ServicesOverviewTabComponent } from './services-overview-tab.component';
import { forkJoin, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { PermissionsService, CaslAction, RbacSubjects } from '@/app/shared/services';
import { CanAccessDirective } from '@/app/shared/directives';

@Component({
    selector: 'qc-client-information-record-detail',
    standalone: true,
    imports: [
        HeaderComponent,
        CommonModule,
        RouterLink,
        Button,
        ClientInformationSectionComponent,
        RecordStatisticsSidebarComponent,
        RecordTimestampsSidebarComponent,
        DocumentApprovalsSidebarComponent,
        TabNavigationComponent,
        ProductsTabComponent,
        ContactsTabComponent,
        WarehouseTabComponent,
        ProcessConfigsTabComponent,
        CirVersionHistoryComponent,
        LabellerPackagerTabComponent,
        FabricatorManufacturerTabComponent,
        MahClientTabComponent,
        WholesalerRetailerTabComponent,
        TesterTabComponent,
        Warehouse3plTabComponent,
        ServicesOverviewTabComponent,
        CanAccessDirective,
    ],
    template: `
        <qc-header [title]="getHeaderTitle()">
            <div class="flex gap-4">
                <div *canAccess="'update'" canAccessSubject="'clients'">
                    <p-button [routerLink]="['/clients/records', recordId(), 'edit']"> Edit Record </p-button>
                </div>
            </div>
        </qc-header>

        <div class="p-10" *ngIf="clientRecord() as record">
            <div class="grid grid-cols-1 xl:grid-cols-3 gap-8">
                <div class="xl:col-span-2">
                    <qc-client-information-section [clientRecord]="record"></qc-client-information-section>
                </div>

                <div class="xl:col-span-1">
                    <qc-record-timestamps-sidebar [clientRecord]="record"></qc-record-timestamps-sidebar>
                    <qc-document-approvals-sidebar [clientRecordId]="clientRecordId()"></qc-document-approvals-sidebar>
                    <!-- <qc-record-statistics-sidebar [statistics]="statistics()" [isLoading]="loadingStatistics()">
                    </qc-record-statistics-sidebar> -->
                </div>
            </div>

            <div class="mt-8">
                <qc-tab-navigation [tabs]="tabs" [activeTab]="activeTab()" (tabChange)="onTabChange($event)">
                </qc-tab-navigation>

                <div class="mt-6">
                    <qc-services-overview-tab
                        *ngIf="activeTab() === 'services-overview'"
                        [clientRecord]="clientRecord()"
                        [getContactName]="getContactName.bind(this)"
                    >
                    </qc-services-overview-tab>

                    <qc-products-tab *ngIf="activeTab() === 'products'" [clientRecordId]="clientRecordId()">
                    </qc-products-tab>

                    <qc-labeller-packager-tab *ngIf="activeTab() === 'labeller-packager'" [clientRecordId]="clientRecordId()">
                    </qc-labeller-packager-tab>

                    <qc-fabricator-manufacturer-tab *ngIf="activeTab() === 'fabricator-manufacturer'" [clientRecordId]="clientRecordId()">
                    </qc-fabricator-manufacturer-tab>

                    <qc-mah-client-tab *ngIf="activeTab() === 'mah-client'" [clientRecordId]="clientRecordId()">
                    </qc-mah-client-tab>

                    <qc-wholesaler-retailer-tab *ngIf="activeTab() === 'wholesaler-retailer'" [clientRecordId]="clientRecordId()">
                    </qc-wholesaler-retailer-tab>

                    <qc-tester-tab *ngIf="activeTab() === 'tester'" [clientRecordId]="clientRecordId()">
                    </qc-tester-tab>

                    <qc-warehouse-3pl-tab *ngIf="activeTab() === 'warehouse-3pl'" [clientRecordId]="clientRecordId()">
                    </qc-warehouse-3pl-tab>

                    <qc-contacts-tab *ngIf="activeTab() === 'contacts'" [clientRecordId]="clientRecordId()">
                    </qc-contacts-tab>

                    <app-warehouse-tab *ngIf="activeTab() === 'warehouse-details'" [clientRecordId]="clientRecordId()">
                    </app-warehouse-tab>

                    <qc-process-configs-tab
                        *ngIf="activeTab() === 'processes'"
                        [clientRecordId]="clientRecordId()"
                        [getProductName]="getProductName.bind(this)"
                        [getOrganizationName]="getOrganizationName.bind(this)"
                        [getContactName]="getContactName.bind(this)"
                    >
                    </qc-process-configs-tab>

                    <qc-cir-version-history
                        *ngIf="activeTab() === 'history'"
                        [clientRecordId]="clientRecordId()"
                    />
                </div>
            </div>
        </div>
    `,
})
export class ClientInformationRecordDetailComponent implements OnInit {
    clientRecord = signal<any | null>(null);
    loadingMainRecord = signal<boolean>(false);

    tempExcursionConfig = signal<any | null>(null);
    loadingTempExcursionConfig = signal<boolean>(false);
    annualActivitiesConfig = signal<any | null>(null);
    loadingAnnualActivitiesConfig = signal<boolean>(false);
    warehouseDetails = signal<any[] | null>(null);
    loadingWarehouseDetails = signal<boolean>(false);
    warehouseProductManagement = signal<any | null>(null);
    loadingWarehouseProductManagement = signal<boolean>(false);

    statistics = signal<{
        products: number;
        organizations: number;
        contacts: number;
        sops: number;
        sites: number;
        processConfigs: {
            total: number;
            disposition: number;
            hcLotRelease: number;
            complaints: number;
            pharmacovigilance: number;
            recall: number;
            temperatureExcursion: number;
            returns: number;
            destruction: number;
            warehouseDetails: number;
        };
    }>({
        products: 0,
        organizations: 0,
        contacts: 0,
        sops: 0,
        sites: 0,
        processConfigs: {
            total: 0,
            disposition: 0,
            hcLotRelease: 0,
            complaints: 0,
            pharmacovigilance: 0,
            recall: 0,
            temperatureExcursion: 0,
            returns: 0,
            destruction: 0,
            warehouseDetails: 0,
        },
    });
    loadingStatistics = signal<boolean>(false);


    recordId = signal<string | null>(null);
    clientRecordId = signal<string>('');
    activeTab = signal<string>('services-overview');

    tabs = [
        { id: 'services-overview', label: 'Services & Overview', shortLabel: 'Services' },
        { id: 'products', label: 'Products', shortLabel: 'Products' },
        { id: 'labeller-packager', label: 'Labeller/Packager', shortLabel: 'Labeller' },
        { id: 'fabricator-manufacturer', label: 'Fabricator/Manufacturer', shortLabel: 'Fabricator' },
        { id: 'mah-client', label: 'MAH/Client', shortLabel: 'MAH' },
        { id: 'wholesaler-retailer', label: 'Wholesaler/Retailer', shortLabel: 'Wholesaler' },
        { id: 'tester', label: 'Tester', shortLabel: 'Tester' },
        { id: 'warehouse-3pl', label: 'Warehouse/3PL', shortLabel: '3PL' },
        { id: 'contacts', label: 'Contacts', shortLabel: 'Contacts' },
        { id: 'warehouse-details', label: 'Warehouse Details', shortLabel: 'Warehouse' },
        { id: 'processes', label: 'Process Configs', shortLabel: 'Processes' },
        { id: 'history', label: 'Version History', shortLabel: 'History' },
    ];

    private contactService = inject(ContactService);
    private organizationService = inject(OrganizationService);
    private productService = inject(ProductService);
    private contactCache = signal<Map<string, string>>(new Map());
    private organizationCache = signal<Map<string, string>>(new Map());
    private productCache = signal<Map<string, string>>(new Map());
    private contactRequests = new Map<string, Promise<string>>();
    private organizationRequests = new Map<string, Promise<string>>();
    private productRequests = new Map<string, Promise<string>>();

    constructor(
        private route: ActivatedRoute,
        private clientRecordsService: ClientRecordsService,
        private router: Router,
    ) { }

    ngOnInit(): void {
        this.route.paramMap.subscribe((params) => {
            const id = params.get('id');
            if (id) {
                this.recordId.set(id);
                this.clientRecordId.set(id);
                this.loadClientRecord(id);
                this.loadAllConfigurations(id);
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

    private loadClientRecord(id: string): void {
        this.loadingMainRecord.set(true);
        this.clientRecordsService.getClientRecord(id).subscribe({
            next: (record) => {
                this.clientRecord.set(record);
                this.loadingMainRecord.set(false);
            },
            error: (error) => {
                console.error('Error loading client record:', error);
                this.loadingMainRecord.set(false);
            },
        });
    }

    private loadAllConfigurations(id: string): void {
        this.loadWarehouseDetails(id);
        this.loadWarehouseProductManagement(id);
    }

    private loadStatistics(id: string): void {
        this.loadingStatistics.set(true);

        forkJoin({
            products: this.clientRecordsService.getProductsForClient(id).pipe(
                map((products) => (Array.isArray(products) ? products.length : 0)),
                catchError(() => of(0)),
            ),
            organizations: this.clientRecordsService.getOrganizationsForClient(id).pipe(
                map((orgs) => (Array.isArray(orgs) ? orgs.length : 0)),
                catchError(() => of(0)),
            ),
            contacts: this.clientRecordsService.getContactsForClient(id).pipe(
                map((contacts) => (Array.isArray(contacts) ? contacts.length : 0)),
                catchError(() => of(0)),
            ),
            sops: this.clientRecordsService.getSOPsForClient(id).pipe(
                map((sops) => (Array.isArray(sops) ? sops.length : 0)),
                catchError(() => of(0)),
            ),
            sites: this.clientRecordsService.getWarehouseDetails(id).pipe(
                map((warehouses) => (Array.isArray(warehouses) ? warehouses.length : 0)),
                catchError(() => of(0)),
            ),
            dispositionConfig: this.clientRecordsService.getDispositionProcessConfig(id).pipe(
                map((config) => (config ? 1 : 0)),
                catchError(() => of(0)),
            ),
            hcLotReleaseConfigs: this.clientRecordsService.getHCLotReleaseConfigs(id).pipe(
                map((configs) => (Array.isArray(configs) ? configs.length : 0)),
                catchError(() => of(0)),
            ),
            complaintsConfig: this.clientRecordsService.getComplaintsProcessConfig(id).pipe(
                map((config) => (config ? 1 : 0)),
                catchError(() => of(0)),
            ),
            pvConfig: this.clientRecordsService.getPVProcessConfig(id).pipe(
                map((config) => (config ? 1 : 0)),
                catchError(() => of(0)),
            ),
            recallConfig: this.clientRecordsService.getRecallProcessConfig(id).pipe(
                map((config) => (config ? 1 : 0)),
                catchError(() => of(0)),
            ),
            tempExcursionConfig: this.clientRecordsService.getTempExcursionPostReleaseConfig(id).pipe(
                map((config) => (config ? 1 : 0)),
                catchError(() => of(0)),
            ),
            returnsConfig: this.clientRecordsService.getReturnsProcessConfig(id).pipe(
                map((config) => (config ? 1 : 0)),
                catchError(() => of(0)),
            ),
            destructionConfig: this.clientRecordsService.getDestructionProcessConfig(id).pipe(
                map((config) => (config ? 1 : 0)),
                catchError(() => of(0)),
            ),
            warehouseDetails: this.clientRecordsService.getWarehouseDetails(id).pipe(
                map((details) => (Array.isArray(details) ? details.length : 0)),
                catchError(() => of(0)),
            ),
        }).subscribe({
            next: (results) => {
                const processConfigsTotal =
                    results.dispositionConfig +
                    results.hcLotReleaseConfigs +
                    results.complaintsConfig +
                    results.pvConfig +
                    results.recallConfig +
                    results.tempExcursionConfig +
                    results.returnsConfig +
                    results.destructionConfig +
                    results.warehouseDetails;

                this.statistics.set({
                    products: results.products,
                    organizations: results.organizations,
                    contacts: results.contacts,
                    sops: results.sops,
                    sites: results.sites,
                    processConfigs: {
                        total: processConfigsTotal,
                        disposition: results.dispositionConfig,
                        hcLotRelease: results.hcLotReleaseConfigs,
                        complaints: results.complaintsConfig,
                        pharmacovigilance: results.pvConfig,
                        recall: results.recallConfig,
                        temperatureExcursion: results.tempExcursionConfig,
                        returns: results.returnsConfig,
                        destruction: results.destructionConfig,
                        warehouseDetails: results.warehouseDetails,
                    },
                });

                this.loadingStatistics.set(false);
            },
            error: (error) => {
                console.error('Error loading statistics:', error);
                this.loadingStatistics.set(false);
            },
        });
    }

    private loadWarehouseDetails(id: string): void {
        this.loadingWarehouseDetails.set(true);
        this.clientRecordsService.getWarehouseDetails(id).subscribe({
            next: (details) => {
                this.warehouseDetails.set(details);
                this.loadingWarehouseDetails.set(false);
            },
            error: (error) => {
                console.error('Error loading warehouse details:', error);
                this.loadingWarehouseDetails.set(false);
            },
        });
    }

    private loadWarehouseProductManagement(id: string): void {
        this.loadingWarehouseProductManagement.set(true);
        this.clientRecordsService.getWarehouseProductManagement(id).subscribe({
            next: (management) => {
                this.warehouseProductManagement.set(management);
                this.loadingWarehouseProductManagement.set(false);
            },
            error: (error) => {
                console.error('Error loading warehouse product management:', error);
                this.loadingWarehouseProductManagement.set(false);
            },
        });
    }

    getHeaderTitle(): string {
        return `Client Information Record - ${this.clientRecord()?.clientName}`;
    }

    getContactName(contactId: string | undefined): string {
        if (!contactId) return 'N/A';

        const cache = this.contactCache();
        if (cache.has(contactId)) {
            return cache.get(contactId)!;
        }

        if (this.contactRequests.has(contactId)) {
            return 'Loading...';
        }

        const requestPromise = new Promise<string>((resolve) => {
            this.contactService.getContactById(contactId).subscribe({
                next: (contact) => {
                    const name = contact.fullName || 'Unknown Contact';
                    const updatedCache = new Map(cache);
                    updatedCache.set(contactId, name);
                    this.contactCache.set(updatedCache);
                    this.contactRequests.delete(contactId);
                    resolve(name);
                },
                error: () => {
                    const updatedCache = new Map(cache);
                    updatedCache.set(contactId, 'Unknown Contact');
                    this.contactCache.set(updatedCache);
                    this.contactRequests.delete(contactId);
                    resolve('Unknown Contact');
                },
            });
        });

        this.contactRequests.set(contactId, requestPromise);

        return 'Loading...';
    }

    getProductName(productId: string): string {
        if (!productId) return 'N/A';

        const cache = this.productCache();
        if (cache.has(productId)) {
            return cache.get(productId)!;
        }

        const requestPromise = new Promise<string>((resolve) => {
            this.productService.getProduct(productId).subscribe({
                next: (product) => {
                    const name = product.productName || 'N/A';
                    const updatedCache = new Map(cache);
                    updatedCache.set(productId, name);
                    this.productCache.set(updatedCache);
                    this.productRequests.delete(productId);
                    resolve(name);
                },
                error: () => {
                    const updatedCache = new Map(cache);
                    updatedCache.set(productId, 'N/A');
                    this.productCache.set(updatedCache);
                    this.productRequests.delete(productId);
                    resolve('N/A');
                },
            });
        });

        this.productRequests.set(productId, requestPromise);

        return 'Loading...';
    }


    getOrganizationName(orgId: string): string {
        if (!orgId) return 'N/A';

        const cache = this.organizationCache();
        if (cache.has(orgId)) {
            return cache.get(orgId)!;
        }

        // Check if request is already in progress
        if (this.organizationRequests.has(orgId)) {
            return 'Loading...';
        }

        const requestPromise = new Promise<string>((resolve) => {
            this.organizationService.getOrganization(orgId).subscribe({
                next: (organization) => {
                    const name = organization.organizationName || 'N/A';
                    const updatedCache = new Map(cache);
                    updatedCache.set(orgId, name);
                    this.organizationCache.set(updatedCache);
                    this.organizationRequests.delete(orgId);
                    resolve(name);
                },
                error: () => {
                    const updatedCache = new Map(cache);
                    updatedCache.set(orgId, 'N/A');
                    this.organizationCache.set(updatedCache);
                    this.organizationRequests.delete(orgId);
                    resolve('N/A');
                },
            });
        });

        this.organizationRequests.set(orgId, requestPromise);

        return 'Loading...';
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

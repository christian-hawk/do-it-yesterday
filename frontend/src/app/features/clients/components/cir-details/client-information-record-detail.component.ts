import { HeaderComponent } from '@/app/shared/components';
import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import { ContactService } from '../../../../core/services/contact.service';
import { OrganizationService } from '../../../../core/services/organization.service';
import { ClientInformationSectionComponent } from './client-information-section.component';
import { ServicesOverviewSectionComponent } from './services-overview-section.component';
import { GeneralOverviewSectionComponent } from './general-overview-section.component';
import { LicensableActivitiesSectionComponent } from './licensable-activities-section.component';
import { RecordStatisticsSidebarComponent } from './record-statistics-sidebar.component';
import { RecordTimestampsSidebarComponent } from './record-timestamps-sidebar.component';
import { DocumentApprovalsSidebarComponent } from './document-approvals-sidebar.component';
import { TabNavigationComponent } from './tab-navigation.component';
import { ProductsTabComponent } from './products-tab.component';
import { OrganizationsTabComponent } from './organizations-tab.component';
import { ContactsTabComponent } from './contacts-tab.component';
import { WarehouseTabComponent } from './warehouse-tab.component';
import { ProcessConfigsTabComponent } from './process-configs-tab.component';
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
        ServicesOverviewSectionComponent,
        GeneralOverviewSectionComponent,
        LicensableActivitiesSectionComponent,
        RecordStatisticsSidebarComponent,
        RecordTimestampsSidebarComponent,
        DocumentApprovalsSidebarComponent,
        TabNavigationComponent,
        ProductsTabComponent,
        OrganizationsTabComponent,
        ContactsTabComponent,
        WarehouseTabComponent,
        ProcessConfigsTabComponent,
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
                    <qc-services-overview-section
                        [clientRecord]="record"
                        [getContactName]="getContactName.bind(this)"
                    ></qc-services-overview-section>
                    <qc-general-overview-section [clientRecord]="record"></qc-general-overview-section>
                    <qc-licensable-activities-section [clientRecord]="record"></qc-licensable-activities-section>
                </div>

                <div class="xl:col-span-1">
                    <qc-record-statistics-sidebar [statistics]="statistics()" [isLoading]="loadingStatistics()">
                    </qc-record-statistics-sidebar>
                    <qc-record-timestamps-sidebar [clientRecord]="record"></qc-record-timestamps-sidebar>
                    <qc-document-approvals-sidebar [clientRecordId]="clientRecordId()"></qc-document-approvals-sidebar>
                </div>
            </div>

            <div class="mt-8">
                <qc-tab-navigation [tabs]="tabs" [activeTab]="activeTab()" (tabChange)="onTabChange($event)">
                </qc-tab-navigation>

                <div class="mt-6">
                    <qc-products-tab *ngIf="activeTab() === 'products'" [clientRecordId]="clientRecordId()">
                    </qc-products-tab>

                    <qc-organizations-tab *ngIf="activeTab() === 'organizations'" [clientRecordId]="clientRecordId()">
                    </qc-organizations-tab>

                    <qc-contacts-tab *ngIf="activeTab() === 'contacts'" [clientRecordId]="clientRecordId()">
                    </qc-contacts-tab>

                    <app-warehouse-tab *ngIf="activeTab() === 'warehouse'" [clientRecordId]="clientRecordId()">
                    </app-warehouse-tab>

                    <qc-process-configs-tab
                        *ngIf="activeTab() === 'processes'"
                        [clientRecordId]="clientRecordId()"
                        [getProductName]="getProductName.bind(this)"
                        [getOrganizationName]="getOrganizationName.bind(this)"
                        [getContactName]="getContactName.bind(this)"
                    >
                    </qc-process-configs-tab>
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
    activeTab = signal<string>('products');

    tabs = [
        { id: 'products', label: 'Products' },
        { id: 'organizations', label: 'Organizations' },
        { id: 'contacts', label: 'Contacts' },
        { id: 'warehouse', label: 'Warehouse' },
        { id: 'processes', label: 'Process Configs' },
    ];

    private contactService = inject(ContactService);
    private organizationService = inject(OrganizationService);
    private contactCache = signal<Map<string, string>>(new Map());
    private organizationCache = signal<Map<string, string>>(new Map());
    private contactRequests = new Map<string, Promise<string>>();
    private organizationRequests = new Map<string, Promise<string>>();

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
        return 'Product Name';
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

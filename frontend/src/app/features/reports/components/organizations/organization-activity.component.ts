import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { HeaderComponent } from '@/app/shared/components';
import { OrganizationService, ReportsService, AuditLogService, ShipmentReportItem } from '@/app/core/services';
import { OrganizationResponseDto } from '@qc/shared';

interface OrganizationActivityItem {
    organizationId: string;
    organizationName: string;
    type: string;
    country: string | null;
    totalShipments: number;
    activeShipments: number;
    completedShipments: number;
    totalProducts: number;
    lastActivityDate: string | null;
    lastActivityType: string | null;
    recentActivityCount: number;
}

@Component({
    selector: 'qc-organization-activity',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        RouterLink,
        ButtonModule,
        TableModule,
        InputTextModule,
        DropdownModule,
        ToastModule,
        TagModule,
        TooltipModule,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Organization Activity Report">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || filteredItems().length === 0"
                />
                <p-button
                    label="Refresh"
                    icon="pi pi-refresh"
                    (click)="loadData()"
                    [loading]="loading()"
                />
            </div>
        </qc-header>

        <div class="p-10">
            <!-- Summary Cards -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total Organizations</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalOrganizations() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-building text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Active This Month</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ activeThisMonth() }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-check-circle text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total Shipments</p>
                            <p class="text-2xl font-bold text-purple-600">{{ totalShipments() }}</p>
                        </div>
                        <div class="p-3 bg-purple-50 rounded-lg">
                            <i class="pi pi-truck text-purple-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Products Linked</p>
                            <p class="text-2xl font-bold text-amber-600">{{ totalProductsLinked() }}</p>
                        </div>
                        <div class="p-3 bg-amber-50 rounded-lg">
                            <i class="pi pi-box text-amber-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Main Table -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <!-- Filters -->
                    <form [formGroup]="filterForm" class="mb-6">
                        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Search Organizations</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by name..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Organization Type</label>
                                <p-dropdown
                                    [options]="organizationTypeOptions"
                                    formControlName="organizationType"
                                    placeholder="All types"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Activity Status</label>
                                <p-dropdown
                                    [options]="activityStatusOptions"
                                    formControlName="activityStatus"
                                    placeholder="All status"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div class="flex items-end">
                                <p-button
                                    label="Clear"
                                    severity="secondary"
                                    variant="text"
                                    size="small"
                                    (click)="clearFilters()"
                                />
                            </div>
                        </div>
                    </form>

                    <!-- Data Table -->
                    <p-table
                        [value]="filteredItems()"
                        [paginator]="true"
                        [rows]="20"
                        [rowsPerPageOptions]="[20, 50, 100]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} organizations"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'totalShipments'"
                        [sortOrder]="-1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="organizationName">
                                    Organization <p-sortIcon field="organizationName" />
                                </th>
                                <th style="width: 140px">Type</th>
                                <th style="width: 100px">Country</th>
                                <th pSortableColumn="totalShipments" style="width: 100px">
                                    Shipments <p-sortIcon field="totalShipments" />
                                </th>
                                <th pSortableColumn="totalProducts" style="width: 100px">
                                    Products <p-sortIcon field="totalProducts" />
                                </th>
                                <th pSortableColumn="lastActivityDate" style="width: 140px">
                                    Last Activity <p-sortIcon field="lastActivityDate" />
                                </th>
                                <th style="width: 120px">Recent Activity</th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-item>
                            <tr>
                                <td>
                                    <a
                                        [routerLink]="['/organizations', item.organizationId]"
                                        class="font-medium text-blue-600 hover:underline"
                                    >
                                        {{ item.organizationName }}
                                    </a>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="formatOrgType(item.type)"
                                        [severity]="getTypeSeverity(item.type)"
                                        styleClass="text-xs"
                                    />
                                </td>
                                <td>
                                    <span class="text-sm text-gray-600">
                                        {{ item.country || '—' }}
                                    </span>
                                </td>
                                <td>
                                    <div class="flex items-center gap-2">
                                        <span class="font-semibold">{{ item.totalShipments }}</span>
                                        @if (item.activeShipments > 0) {
                                            <span class="text-xs text-emerald-600">
                                                ({{ item.activeShipments }} active)
                                            </span>
                                        }
                                    </div>
                                </td>
                                <td>
                                    <span class="font-semibold">{{ item.totalProducts }}</span>
                                </td>
                                <td>
                                    @if (item.lastActivityDate) {
                                        <div>
                                            <span class="text-sm text-gray-600">
                                                {{ formatDate(item.lastActivityDate) }}
                                            </span>
                                            @if (item.lastActivityType) {
                                                <span class="block text-xs text-gray-400">
                                                    {{ formatActivityType(item.lastActivityType) }}
                                                </span>
                                            }
                                        </div>
                                    } @else {
                                        <span class="text-gray-400">Never</span>
                                    }
                                </td>
                                <td>
                                    @if (item.recentActivityCount > 0) {
                                        <span
                                            class="px-2 py-1 rounded-full text-xs font-medium"
                                            [ngClass]="{
                                                'bg-emerald-100 text-emerald-700': item.recentActivityCount >= 10,
                                                'bg-blue-100 text-blue-700': item.recentActivityCount >= 5 && item.recentActivityCount < 10,
                                                'bg-gray-100 text-gray-700': item.recentActivityCount < 5
                                            }"
                                        >
                                            {{ item.recentActivityCount }} actions
                                        </span>
                                    } @else {
                                        <span class="text-gray-400 text-sm">Inactive</span>
                                    }
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="7" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-building text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No organizations found</p>
                                        <p class="text-sm mt-1">Try adjusting your filters</p>
                                    </div>
                                </td>
                            </tr>
                        </ng-template>
                    </p-table>
                </div>
            </div>
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class OrganizationActivityComponent implements OnInit {
    private organizationService = inject(OrganizationService);
    private reportsService = inject(ReportsService);
    private auditLogService = inject(AuditLogService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    items = signal<OrganizationActivityItem[]>([]);
    filteredItems = signal<OrganizationActivityItem[]>([]);
    loading = signal(false);
    filterForm: FormGroup;

    organizationTypeOptions = [
        { label: 'Client', value: 'CLIENT' },
        { label: 'Importer', value: 'IMPORTER' },
        { label: 'Distributor', value: 'DISTRIBUTOR' },
        { label: 'Fabricator', value: 'FABRICATOR' },
        { label: 'Manufacturer', value: 'MANUFACTURER' },
        { label: 'Tester', value: 'TESTER' },
        { label: 'MAH', value: 'MAH' },
        { label: 'Packager/Labeler', value: 'PACKAGER_LABELER' },
        { label: 'Wholesaler', value: 'WHOLESALER' },
    ];

    activityStatusOptions = [
        { label: 'Active (last 30 days)', value: 'active' },
        { label: 'Moderate (31-90 days)', value: 'moderate' },
        { label: 'Inactive (90+ days)', value: 'inactive' },
    ];

    totalOrganizations = computed(() => this.filteredItems().length);
    totalShipments = computed(() => this.filteredItems().reduce((sum, item) => sum + item.totalShipments, 0));
    totalProductsLinked = computed(() => {
        // Count unique products
        const uniqueProducts = new Set<number>();
        this.filteredItems().forEach((item) => {
            uniqueProducts.add(item.totalProducts);
        });
        return this.filteredItems().reduce((sum, item) => sum + item.totalProducts, 0);
    });
    
    activeThisMonth = computed(() => {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        return this.filteredItems().filter((item) => {
            if (!item.lastActivityDate) return false;
            return new Date(item.lastActivityDate) >= thirtyDaysAgo;
        }).length;
    });

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            organizationType: [null],
            activityStatus: [null],
        });

        this.filterForm.valueChanges.subscribe(() => {
            this.applyFilters();
        });
    }

    ngOnInit(): void {
        this.loadData();
    }

    loadData(): void {
        this.loading.set(true);

        forkJoin({
            organizations: this.organizationService.getAllOrganizations(),
            shipments: this.reportsService.getShipmentStatusDashboard(),
        }).subscribe({
            next: ({ organizations, shipments }) => {
                // Also load audit logs
                this.auditLogService.getAllAuditLogs(500, 0).then((auditLogs) => {
                    const activityItems = this.calculateOrganizationActivity(
                        organizations,
                        shipments,
                        auditLogs,
                    );
                    this.items.set(activityItems);
                    this.applyFilters();
                    this.loading.set(false);
                }).catch(() => {
                    // Continue without audit logs
                    const activityItems = this.calculateOrganizationActivity(
                        organizations,
                        shipments,
                        [],
                    );
                    this.items.set(activityItems);
                    this.applyFilters();
                    this.loading.set(false);
                });
            },
            error: (error) => {
                console.error('Error loading organization activity data:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load organization activity',
                });
                this.loading.set(false);
            },
        });
    }

    private calculateOrganizationActivity(
        organizations: OrganizationResponseDto[],
        shipments: ShipmentReportItem[],
        auditLogs: any[],
    ): OrganizationActivityItem[] {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        return organizations.map((org) => {
            // Find shipments where this organization is involved (customer or fabricator)
            const orgShipments = shipments.filter((s) => 
                s.customer === org.id || s.customerName === org.organizationName || s.fabricator === org.organizationName
            );

            // Find audit logs related to this organization
            const orgAuditLogs = auditLogs.filter((log) => 
                log.subjectId === org.id || 
                (log.details && JSON.stringify(log.details).includes(org.id))
            );

            // Get last activity from audit logs or shipments
            const lastAuditLog = orgAuditLogs
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
            
            const lastShipment = orgShipments
                .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];

            let lastActivityDate: string | null = null;
            let lastActivityType: string | null = null;

            if (lastAuditLog && lastShipment) {
                if (new Date(lastAuditLog.createdAt) > new Date(lastShipment.updatedAt)) {
                    lastActivityDate = lastAuditLog.createdAt;
                    lastActivityType = lastAuditLog.action;
                } else {
                    lastActivityDate = lastShipment.updatedAt;
                    lastActivityType = 'SHIPMENT_UPDATED';
                }
            } else if (lastAuditLog) {
                lastActivityDate = lastAuditLog.createdAt;
                lastActivityType = lastAuditLog.action;
            } else if (lastShipment) {
                lastActivityDate = lastShipment.updatedAt;
                lastActivityType = 'SHIPMENT_UPDATED';
            }

            // Count recent activity (last 30 days)
            const recentActivityCount = orgAuditLogs.filter((log) => 
                new Date(log.createdAt) >= thirtyDaysAgo
            ).length;

            // Count unique products from shipments
            const uniqueProducts = new Set<string>();
            orgShipments.forEach((s) => {
                if (s.productId) uniqueProducts.add(s.productId);
            });

            return {
                organizationId: org.id,
                organizationName: org.organizationName,
                type: org.organizationType || 'UNKNOWN',
                country: org.address ? this.extractCountry(org.address) : null,
                totalShipments: orgShipments.length,
                activeShipments: orgShipments.filter((s) => 
                    s.projectStatus && !['Completed', 'COMPLETED', 'Cancelled', 'CANCELLED'].includes(s.projectStatus)
                ).length,
                completedShipments: orgShipments.filter((s) => 
                    s.projectStatus === 'Completed' || s.projectStatus === 'COMPLETED'
                ).length,
                totalProducts: uniqueProducts.size,
                lastActivityDate,
                lastActivityType,
                recentActivityCount,
            };
        });
    }

    applyFilters(): void {
        const { searchTerm, organizationType, activityStatus } = this.filterForm.value;
        let filtered = [...this.items()];

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter((item) =>
                item.organizationName.toLowerCase().includes(term),
            );
        }

        if (organizationType) {
            filtered = filtered.filter((item) => item.type === organizationType);
        }

        if (activityStatus) {
            const now = new Date();
            const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

            filtered = filtered.filter((item) => {
                if (!item.lastActivityDate) {
                    return activityStatus === 'inactive';
                }
                const activityDate = new Date(item.lastActivityDate);
                switch (activityStatus) {
                    case 'active':
                        return activityDate >= thirtyDaysAgo;
                    case 'moderate':
                        return activityDate < thirtyDaysAgo && activityDate >= ninetyDaysAgo;
                    case 'inactive':
                        return activityDate < ninetyDaysAgo;
                    default:
                        return true;
                }
            });
        }

        this.filteredItems.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    formatDate(date: string): string {
        return new Date(date).toLocaleDateString('en-CA');
    }

    formatOrgType(type: string): string {
        const typeMap: Record<string, string> = {
            CLIENT: 'Client',
            IMPORTER: 'Importer',
            DISTRIBUTOR: 'Distributor',
            FABRICATOR: 'Fabricator',
            MANUFACTURER: 'Manufacturer',
            TESTER: 'Tester',
            MAH: 'MAH',
            PACKAGER_LABELER: 'Packager/Labeler',
            WHOLESALER: 'Wholesaler',
            PRIMARY_PACKAGER: 'Primary Packager',
            SECONDARY_PACKAGER: 'Secondary Packager',
            THIRD_PARTY_LOGISTICS: '3PL',
            LABELLER: 'Labeller',
            SUPPLIER: 'Supplier',
        };
        return typeMap[type] || type;
    }

    getTypeSeverity(type: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (type) {
            case 'CLIENT':
                return 'info';
            case 'FABRICATOR':
            case 'MANUFACTURER':
                return 'success';
            case 'TESTER':
                return 'warning';
            default:
                return 'secondary';
        }
    }

    formatActivityType(action: string): string {
        const actionMap: Record<string, string> = {
            SHIPMENT_CREATED: 'Shipment Created',
            SHIPMENT_UPDATED: 'Shipment Updated',
            ORGANIZATION_CREATED: 'Org Created',
            ORGANIZATION_UPDATED: 'Org Updated',
        };
        return actionMap[action] || action.replace(/_/g, ' ').toLowerCase();
    }

    private extractCountry(address: string): string | null {
        if (!address) return null;
        // Try to extract country from common address patterns (last part after comma)
        const parts = address.split(',').map((p) => p.trim());
        if (parts.length > 0) {
            const lastPart = parts[parts.length - 1];
            // Check if it looks like a country (doesn't have numbers)
            if (!/\d/.test(lastPart) && lastPart.length <= 30) {
                return lastPart;
            }
        }
        return null;
    }

    exportToCsv(): void {
        const items = this.filteredItems();
        const headers = [
            'Organization Name',
            'Type',
            'Country',
            'Total Shipments',
            'Active Shipments',
            'Completed Shipments',
            'Products Linked',
            'Last Activity Date',
            'Last Activity Type',
            'Recent Activity (30d)',
        ];
        const rows = items.map((item) => [
            item.organizationName,
            item.type,
            item.country || '',
            item.totalShipments.toString(),
            item.activeShipments.toString(),
            item.completedShipments.toString(),
            item.totalProducts.toString(),
            item.lastActivityDate || '',
            item.lastActivityType || '',
            item.recentActivityCount.toString(),
        ]);

        const csvContent = [headers, ...rows]
            .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `organization-activity-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${items.length} organizations`,
        });
    }
}

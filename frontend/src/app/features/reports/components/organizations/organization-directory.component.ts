import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { MultiSelectModule } from 'primeng/multiselect';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { OrganizationService } from '@/app/core/services';
import { OrganizationResponseDto, TESTER_ORGANIZATION_TYPES } from '@qc/shared';

@Component({
    selector: 'qc-organization-directory',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        TableModule,
        InputTextModule,
        DropdownModule,
        ToastModule,
        TagModule,
        TooltipModule,
        MultiSelectModule,
        ChartModule,
        RouterLink,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Organization Directory Report">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || filteredOrganizations().length === 0"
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
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalOrganizations() }}</p>
                        </div>
                        <div class="p-3 bg-gray-100 rounded-lg">
                            <i class="pi pi-building text-gray-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Clients</p>
                            <p class="text-2xl font-bold text-blue-600">{{ clientCount() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-briefcase text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Fabricators</p>
                            <p class="text-2xl font-bold text-purple-600">{{ fabricatorCount() }}</p>
                        </div>
                        <div class="p-3 bg-purple-50 rounded-lg">
                            <i class="pi pi-cog text-purple-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Testers</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ testerCount() }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-flask text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">With DEL</p>
                            <p class="text-2xl font-bold text-amber-600">{{ withDelCount() }}</p>
                        </div>
                        <div class="p-3 bg-amber-50 rounded-lg">
                            <i class="pi pi-id-card text-amber-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Organizations by Type</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="typeChart()" [options]="pieChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">License Distribution</h3>
                    <div style="height: 280px">
                        <p-chart type="bar" [data]="licenseChart()" [options]="barChartOptions" />
                    </div>
                </div>
            </div>

            <!-- Main Table -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <!-- Filters -->
                    <form [formGroup]="filterForm" class="mb-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Search</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search organizations..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Type</label>
                                <p-multiSelect
                                    [options]="typeOptions()"
                                    formControlName="types"
                                    placeholder="All types"
                                    styleClass="w-full"
                                    [showClear]="true"
                                    [maxSelectedLabels]="2"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Has License</label>
                                <p-dropdown
                                    [options]="licenseOptions"
                                    formControlName="hasLicense"
                                    placeholder="Any"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div class="flex items-end">
                                <p-button
                                    label="Clear Filters"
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
                        [value]="filteredOrganizations()"
                        [paginator]="true"
                        [rows]="15"
                        [rowsPerPageOptions]="[15, 30, 50, 100]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} organizations"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'organizationName'"
                        [sortOrder]="1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="organizationName">
                                    Name <p-sortIcon field="organizationName" />
                                </th>
                                <th pSortableColumn="organizationType" style="width: 140px">
                                    Type <p-sortIcon field="organizationType" />
                                </th>
                                <th style="width: 120px">Address</th>
                                <th style="width: 200px">Licenses</th>
                                <th style="width: 150px">Testing Services</th>
                                <th style="width: 60px"></th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-org>
                            <tr>
                                <td>
                                    <a
                                        [routerLink]="['/mpd/organizations', org.id]"
                                        class="text-lime-600 hover:underline font-medium"
                                    >
                                        {{ org.organizationName }}
                                    </a>
                                    @if (org.address) {
                                        <span class="block text-xs text-gray-400 truncate max-w-xs">
                                            {{ org.address }}
                                        </span>
                                    }
                                </td>
                                <td>
                                    <p-tag
                                        [value]="formatType(org.organizationType)"
                                        [severity]="getTypeSeverity(org.organizationType)"
                                        styleClass="text-xs"
                                    />
                                </td>
                                <td>
                                    <span class="text-xs text-gray-500 truncate max-w-xs block">{{ org.address || '—' }}</span>
                                </td>
                                <td>
                                    <div class="flex flex-wrap gap-1">
                                        @if (org.hasDel) {
                                            <span class="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-xs rounded" [pTooltip]="org.delNumber || 'DEL'">
                                                DEL
                                            </span>
                                        }
                                        @if (org.hasNhpSiteLicence) {
                                            <span class="px-1.5 py-0.5 bg-purple-50 text-purple-700 text-xs rounded" [pTooltip]="org.nhpSiteLicence || 'NHP'">
                                                NHP
                                            </span>
                                        }
                                        @if (org.hasMdel) {
                                            <span class="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 text-xs rounded" [pTooltip]="org.mdelNumber || 'MDEL'">
                                                MDEL
                                            </span>
                                        }
                                        @if (org.hasDealersLicence) {
                                            <span class="px-1.5 py-0.5 bg-amber-50 text-amber-700 text-xs rounded">
                                                Dealer
                                            </span>
                                        }
                                        @if (!org.hasDel && !org.hasNhpSiteLicence && !org.hasMdel && !org.hasDealersLicence) {
                                            <span class="text-xs text-gray-300">—</span>
                                        }
                                    </div>
                                </td>
                                <td>
                                    <div class="flex flex-wrap gap-1">
                                        @if (org.testingServiceApi) {
                                            <span class="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-xs rounded">API</span>
                                        }
                                        @if (org.testingServiceId) {
                                            <span class="px-1.5 py-0.5 bg-purple-50 text-purple-700 text-xs rounded">ID</span>
                                        }
                                        @if (org.testingServiceConfirmatory) {
                                            <span class="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 text-xs rounded">Confirm</span>
                                        }
                                        @if (!org.testingServiceApi && !org.testingServiceId && !org.testingServiceConfirmatory) {
                                            <span class="text-xs text-gray-300">—</span>
                                        }
                                    </div>
                                </td>
                                <td>
                                    <p-button
                                        icon="pi pi-external-link"
                                        variant="text"
                                        severity="secondary"
                                        size="small"
                                        [routerLink]="['/mpd/organizations', org.id]"
                                        [pTooltip]="'View details'"
                                    />
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="6" class="text-center py-12">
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
export class OrganizationDirectoryComponent implements OnInit {
    private organizationService = inject(OrganizationService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    organizations = signal<OrganizationResponseDto[]>([]);
    filteredOrganizations = signal<OrganizationResponseDto[]>([]);
    loading = signal(false);
    filterForm: FormGroup;

    totalOrganizations = computed(() => this.filteredOrganizations().length);
    
    clientCount = computed(() =>
        this.filteredOrganizations().filter((o) => o.organizationType === 'CLIENT').length,
    );

    fabricatorCount = computed(() =>
        this.filteredOrganizations().filter((o) => o.organizationType === 'FABRICATOR_MANUFACTURER').length,
    );

    testerCount = computed(() =>
        this.filteredOrganizations().filter((o) =>
            (TESTER_ORGANIZATION_TYPES as readonly string[]).includes(o.organizationType)
        ).length,
    );

    withDelCount = computed(() =>
        this.filteredOrganizations().filter((o) => o.hasDel).length,
    );

    typeOptions = computed(() => {
        const types = new Set<string>();
        this.organizations().forEach((o) => types.add(o.organizationType));
        return Array.from(types)
            .sort()
            .map((t) => ({ label: this.formatType(t), value: t }));
    });

    licenseOptions = [
        { label: 'Has DEL', value: 'del' },
        { label: 'Has NHP', value: 'nhp' },
        { label: 'Has MDEL', value: 'mdel' },
        { label: 'Has Dealers License', value: 'dealers' },
    ];

    // Chart data
    typeChart = computed(() => {
        const orgs = this.filteredOrganizations();
        const typeCounts: Record<string, number> = {};
        orgs.forEach(o => {
            typeCounts[o.organizationType] = (typeCounts[o.organizationType] || 0) + 1;
        });
        const sorted = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);
        const colors = ['#3b82f6', '#8b5cf6', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899', '#84cc16'];
        return {
            labels: sorted.map(([k]) => this.formatType(k)),
            datasets: [{ data: sorted.map(([, v]) => v), backgroundColor: colors.slice(0, sorted.length), borderWidth: 0 }]
        };
    });

    licenseChart = computed(() => {
        const orgs = this.filteredOrganizations();
        const del = orgs.filter(o => o.hasDel).length;
        const nhp = orgs.filter(o => o.hasNhpSiteLicence).length;
        const mdel = orgs.filter(o => o.hasMdel).length;
        const dealers = orgs.filter(o => o.hasDealersLicence).length;
        return {
            labels: ['DEL', 'NHP', 'MDEL', 'Dealers'],
            datasets: [{ label: 'Organizations', data: [del, nhp, mdel, dealers], backgroundColor: ['#3b82f6', '#8b5cf6', '#22c55e', '#f59e0b'], borderRadius: 6 }]
        };
    });

    pieChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '60%',
        plugins: { legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 12 } } }
    };

    barChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 5 }, grid: { color: '#f3f4f6' } }, x: { grid: { display: false } } }
    };

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            types: [null],
            hasLicense: [null],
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
        this.organizationService.getAllOrganizations().subscribe({
            next: (data) => {
                this.organizations.set(data);
                this.applyFilters();
                this.loading.set(false);
            },
            error: (error: unknown) => {
                console.error('Error loading organizations:', error);
                let errorMessage = 'Failed to load organizations';
                if (error instanceof HttpErrorResponse) {
                    errorMessage = error.error?.message || error.message || errorMessage;
                }
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: errorMessage,
                });
                this.loading.set(false);
            },
        });
    }

    applyFilters(): void {
        const { searchTerm, types, hasLicense } = this.filterForm.value;
        let filtered = [...this.organizations()];

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (o) =>
                    o.organizationName.toLowerCase().includes(term) ||
                    (o.address || '').toLowerCase().includes(term) ||
                    (o.delNumber || '').toLowerCase().includes(term),
            );
        }

        if (types && types.length > 0) {
            filtered = filtered.filter((o) => types.includes(o.organizationType));
        }

        if (hasLicense) {
            switch (hasLicense) {
                case 'del':
                    filtered = filtered.filter((o) => o.hasDel);
                    break;
                case 'nhp':
                    filtered = filtered.filter((o) => o.hasNhpSiteLicence);
                    break;
                case 'mdel':
                    filtered = filtered.filter((o) => o.hasMdel);
                    break;
                case 'dealers':
                    filtered = filtered.filter((o) => o.hasDealersLicence);
                    break;
            }
        }

        this.filteredOrganizations.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    formatType(type: string): string {
        return type
            .replace(/_/g, ' ')
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase());
    }

    getTypeSeverity(type: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        const typeMap: Record<string, 'success' | 'info' | 'warning' | 'danger' | 'secondary'> = {
            CLIENT: 'info',
            FABRICATOR: 'warning',
            TESTER: 'success',
            MAH: 'danger',
            MANUFACTURER: 'secondary',
            DISTRIBUTOR: 'info',
        };
        return typeMap[type] || 'secondary';
    }

    exportToCsv(): void {
        const orgs = this.filteredOrganizations();
        const headers = [
            'Name',
            'Type',
            'Address',
            'DEL Number',
            'Has DEL',
            'NHP Site Licence',
            'Has NHP',
            'MDEL Number',
            'Has MDEL',
            'Has Dealers Licence',
            'Testing API',
            'Testing ID',
            'Testing Confirmatory',
            'Notes',
        ];

        const rows = orgs.map((o) => [
            o.organizationName,
            o.organizationType,
            o.address || '',
            o.delNumber || '',
            o.hasDel ? 'Yes' : 'No',
            o.nhpSiteLicence || '',
            o.hasNhpSiteLicence ? 'Yes' : 'No',
            o.mdelNumber || '',
            o.hasMdel ? 'Yes' : 'No',
            o.hasDealersLicence ? 'Yes' : 'No',
            o.testingServiceApi ? 'Yes' : 'No',
            o.testingServiceId ? 'Yes' : 'No',
            o.testingServiceConfirmatory ? 'Yes' : 'No',
            o.notes || '',
        ]);

        const csvContent = [headers, ...rows]
            .map((row) =>
                row
                    .map((cell) => {
                        const escaped = cell.replace(/"/g, '""');
                        if (escaped.includes(',') || escaped.includes('"') || escaped.includes('\n')) {
                            return `"${escaped}"`;
                        }
                        return escaped;
                    })
                    .join(','),
            )
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `organization-directory-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${orgs.length} organizations`,
        });
    }
}


import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { HeaderComponent } from '@/app/shared/components';
import { CanAccessDirective } from '@/app/shared/directives/can-access.directive';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { APP_CONFIG } from '@environments/environment';

interface ShipmentItem {
    id: string;
    customer?: string | null;
    customerName?: string | null;
    assigneeName?: string | null;
    shipmentRef?: string | null;
    lotNumbers?: string[];
    createdAt: string;
    isDraft?: boolean;
    progressPercent?: number;
    projectStatus?: string;
}

@Component({
    selector: 'qc-release-list',
    standalone: true,
    imports: [
        HeaderComponent,
        CommonModule,
        ReactiveFormsModule,
        TableModule,
        InputTextModule,
        ButtonModule,
        DropdownModule,
        CalendarModule,
        RouterLink,
        CanAccessDirective,
    ],
    template: `
        <qc-header title="Dispositions">
            <div class="flex gap-4">
                <p-button *canAccess="'create'; subject: 'clients'" label="Create New Disposition" [routerLink]="['/release/create']" />
            </div>
        </qc-header>

        <div class="p-10">
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6">
                    <div class="flex justify-end mb-2">
                        <p-button
                            label="Clear Filters"
                            severity="secondary"
                            variant="text"
                            size="small"
                            icon="pi pi-filter-slash"
                            (click)="clearFilters()"
                        />
                    </div>

                    <form [formGroup]="filterForm">
                        <p-table
                            [value]="filteredShipments()"
                            [paginator]="true"
                            [rows]="10"
                            [showCurrentPageReport]="true"
                            currentPageReportTemplate="Showing {first} to {last} of {totalRecords} records"
                            styleClass="p-datatable-sm"
                            responsiveLayout="scroll"
                        >
                            <ng-template pTemplate="header">
                                <tr>
                                    <th>Disposition</th>
                                    <th>Customer</th>
                                    <th>Lots</th>
                                    <th>Status</th>
                                    <th>Progress</th>
                                    <th style="min-width: 200px">Created</th>
                                    <th></th>
                                </tr>
                                <tr>
                                    <th>
                                        <input
                                            type="text"
                                            pInputText
                                            formControlName="shipmentRef"
                                            placeholder="Filter..."
                                            class="w-full text-sm"
                                            pSize="small"
                                        />
                                    </th>
                                    <th>
                                        <input
                                            type="text"
                                            pInputText
                                            formControlName="customerName"
                                            placeholder="Filter..."
                                            class="w-full text-sm"
                                            pSize="small"
                                        />
                                    </th>
                                    <th>
                                        <input
                                            type="text"
                                            pInputText
                                            formControlName="lotNumbers"
                                            placeholder="Filter..."
                                            class="w-full text-sm"
                                            pSize="small"
                                        />
                                    </th>
                                    <th>
                                        <p-dropdown
                                            [options]="statusOptions"
                                            formControlName="projectStatus"
                                            placeholder="All"
                                            [showClear]="true"
                                            [scrollHeight]="'300px'"
                                            styleClass="w-full"
                                            appendTo="body"
                                        />
                                    </th>
                                    <th>
                                        <p-dropdown
                                            [options]="progressOptions"
                                            formControlName="progressRange"
                                            placeholder="Any"
                                            [showClear]="true"
                                            styleClass="w-full"
                                            appendTo="body"
                                        />
                                    </th>
                                    <th>
                                        <p-calendar
                                            formControlName="dateRange"
                                            selectionMode="range"
                                            placeholder="Date range"
                                            [showIcon]="true"
                                            styleClass="w-full"
                                            dateFormat="yy-mm-dd"
                                            [showButtonBar]="true"
                                            appendTo="body"
                                        />
                                    </th>
                                    <th></th>
                                </tr>
                            </ng-template>
                            <ng-template pTemplate="body" let-s>
                                <tr>
                                    <td>
                                        <a
                                            [routerLink]="['/release', s.id]"
                                            class="hover:underline font-medium"
                                            [ngClass]="(s.shipmentRef || '').startsWith('DAP-') ? 'text-lime-600' : 'text-neutral-400'"
                                        >
                                            {{ s.shipmentRef || s.id.slice(0, 8) }}
                                        </a>
                                    </td>
                                    <td>
                                        <div class="font-semibold">{{ s.customerName || '—' }}</div>
                                    </td>
                                    <td>{{ s.lotNumbers?.join(', ') || '—' }}</td>
                                    <td>
                                        <span class="px-2 py-1 rounded-full text-xs font-medium"
                                              [ngClass]="{
                                                  'bg-yellow-100 text-yellow-800': (s.projectStatus || 'Draft') === 'Draft',
                                                  'bg-blue-100 text-blue-800': s.projectStatus === 'In Progress',
                                                  'bg-purple-100 text-purple-800': s.projectStatus === 'Pending Review',
                                                  'bg-green-100 text-green-800': s.projectStatus === 'Completed',
                                                  'bg-red-100 text-red-800': s.projectStatus === 'On Hold'
                                              }">
                                            {{ s.projectStatus || 'Draft' }}
                                        </span>
                                    </td>
                                    <td>
                                        <div class="flex items-center gap-2">
                                            <div class="w-20 h-2 bg-neutral-200 rounded-full overflow-hidden">
                                                <div class="h-full bg-lime-600 transition-all"
                                                     [style.width.%]="s.progressPercent || 0"></div>
                                            </div>
                                            <span class="text-xs text-neutral-600">{{ s.progressPercent || 0 }}%</span>
                                        </div>
                                    </td>
                                    <td>{{ s.createdAt | date: 'mediumDate' }}</td>
                                    <td>
                                        <div class="min-h-[48px] flex items-center justify-end">
                                            <p-button
                                                variant="text"
                                                severity="secondary"
                                                size="small"
                                                [routerLink]="['/release', s.id]"
                                                icon="pi pi-angle-right"
                                                label="Open"
                                            />
                                        </div>
                                    </td>
                                </tr>
                            </ng-template>
                            <ng-template pTemplate="emptymessage">
                                <tr>
                                    <td colspan="7" class="text-center py-12">
                                        <div class="text-gray-500">
                                            <i class="pi pi-inbox text-4xl mb-3 block"></i>
                                            <p class="text-lg font-medium">No dispositions found</p>
                                            <p class="text-sm mt-1">Try adjusting your filters</p>
                                        </div>
                                    </td>
                                </tr>
                            </ng-template>
                        </p-table>
                    </form>
                </div>
            </div>
        </div>
    `,
})
export class ReleaseListComponent implements OnInit {
    private readonly http = inject(HttpClient);
    private readonly fb = inject(FormBuilder);
    private readonly router = inject(Router);

    allShipments = signal<ShipmentItem[]>([]);
    filteredShipments = signal<ShipmentItem[]>([]);
    filterForm!: FormGroup;

    statusOptions = [
        { label: 'Draft', value: 'Draft' },
        { label: 'In Progress', value: 'In Progress' },
        { label: 'Pending Review', value: 'Pending Review' },
        { label: 'Completed', value: 'Completed' },
        { label: 'On Hold', value: 'On Hold' },
    ];

    progressOptions = [
        { label: '0\u201325%', value: '0-25' },
        { label: '25\u201350%', value: '25-50' },
        { label: '50\u201375%', value: '50-75' },
        { label: '75\u2013100%', value: '75-100' },
    ];

    ngOnInit(): void {
        this.filterForm = this.fb.group({
            shipmentRef: [''],
            customerName: [''],
            lotNumbers: [''],
            projectStatus: [null],
            progressRange: [null],
            dateRange: [null],
        });

        this.filterForm.valueChanges.subscribe(() => this.applyFilters());

        this.http.get<{ data: ShipmentItem[] }>(`${APP_CONFIG.apiUrl}/shipments`).subscribe((res) => {
            this.allShipments.set(res.data);
            this.applyFilters();
        });
    }

    applyFilters(): void {
        const { shipmentRef, customerName, lotNumbers, projectStatus, progressRange, dateRange } =
            this.filterForm.value;

        let filtered = [...this.allShipments()];

        const shipmentRefTerm = (shipmentRef || '').trim().toLowerCase();
        if (shipmentRefTerm) {
            filtered = filtered.filter((s) =>
                (s.shipmentRef || '').toLowerCase().includes(shipmentRefTerm),
            );
        }

        const customerNameTerm = (customerName || '').trim().toLowerCase();
        if (customerNameTerm) {
            filtered = filtered.filter((s) =>
                (s.customerName || '').toLowerCase().includes(customerNameTerm),
            );
        }

        const lotNumbersTerm = (lotNumbers || '').trim().toLowerCase();
        if (lotNumbersTerm) {
            filtered = filtered.filter((s) =>
                (s.lotNumbers || []).join(', ').toLowerCase().includes(lotNumbersTerm),
            );
        }

        if (projectStatus) {
            filtered = filtered.filter((s) => (s.projectStatus || 'Draft') === projectStatus);
        }

        if (progressRange) {
            const [minStr, maxStr] = progressRange.split('-');
            const min = parseInt(minStr, 10);
            const max = parseInt(maxStr, 10);
            filtered = filtered.filter((s) => {
                const progress = s.progressPercent || 0;
                return progress >= min && progress <= max;
            });
        }

        if (dateRange && dateRange.length === 2 && dateRange[0] && dateRange[1]) {
            const startDate = new Date(dateRange[0]);
            const endDate = new Date(dateRange[1]);
            endDate.setHours(23, 59, 59, 999);

            filtered = filtered.filter((s) => {
                const createdAt = new Date(s.createdAt);
                return createdAt >= startDate && createdAt <= endDate;
            });
        }

        this.filteredShipments.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }
}

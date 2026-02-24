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
                    <form [formGroup]="filterForm">
                        <div class="mb-6 flex flex-col md:flex-row gap-4">
                            <div class="flex-1">
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by customer, lot number, or shipment ref..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                    pSize="large"
                                />
                            </div>
                        </div>
                    </form>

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
                                <th>Created</th>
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
                    </p-table>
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

    ngOnInit(): void {
        this.filterForm = this.fb.group({
            searchTerm: [''],
        });

        this.filterForm.valueChanges.subscribe(() => this.applyFilters());

        this.http.get<{ data: ShipmentItem[] }>(`${APP_CONFIG.apiUrl}/shipments`).subscribe((res) => {
            this.allShipments.set(res.data);
            this.filteredShipments.set(res.data);
        });
    }

    applyFilters(): void {
        const term = (this.filterForm.get('searchTerm')?.value || '').toLowerCase();
        const filtered = this.allShipments().filter((s) => {
            return (
                (s.customerName || '').toLowerCase().includes(term) ||
                (s.shipmentRef || '').toLowerCase().includes(term) ||
                (s.lotNumbers || []).join(',').toLowerCase().includes(term)
            );
        });
        this.filteredShipments.set(filtered);
    }
}



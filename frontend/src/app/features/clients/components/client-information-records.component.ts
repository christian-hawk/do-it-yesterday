import { HeaderComponent } from '@/app/shared/components';
import { Component, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { ClientRecord } from '@/app/shared/interfaces';
import { mockClientRecords } from '../data/mock-client-data';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ContextMenu, ContextMenuModule } from 'primeng/contextmenu';
import { MenuItem } from 'primeng/api';

@Component({
    selector: 'qc-client-information-records',
    standalone: true,
    imports: [
        HeaderComponent,
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        TableModule,
        InputTextModule,
        SelectModule,
        ContextMenuModule,
        RouterLink,
    ],
    template: `
        <qc-header title="Client Information Records">
            <div class="flex gap-4">
                <p-button label="Create New Record" (click)="createNewRecord()" />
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
                                    placeholder="Search by client name, document number, or website..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                    pSize="large"
                                />
                            </div>
                            <div class="flex gap-4">
                                <p-select
                                    [options]="statusOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    placeholder="All Status"
                                    formControlName="statusFilter"
                                />
                                <p-select
                                    [options]="serviceOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    placeholder="All Services"
                                    formControlName="serviceFilter"
                                />
                            </div>
                        </div>
                    </form>

                    <p-table
                        [value]="filteredRecords()"
                        [paginator]="true"
                        [rows]="10"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} records"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th>Document</th>
                                <th>Client Name</th>
                                <th>Address</th>
                                <th>Services</th>
                                <th>As of Date</th>
                                <th>Last Updated</th>
                                <th></th>
                            </tr>
                        </ng-template>
                        <ng-template pTemplate="body" let-record>
                            <tr>
                                <td>
                                    <div class="min-h-[48px] flex flex-col justify-center">
                                        <a
                                            [routerLink]="[record.recordId]"
                                            class="text-sm font-bold hover:underline"
                                            >{{ record.documentNumber }}</a
                                        >
                                        <div class="text-sm text-gray-500">{{ record.qualityManualRef }}</div>
                                    </div>
                                </td>
                                <td>
                                    <div class="min-h-[48px] flex flex-col justify-center">
                                        <div class="text-sm font-medium text-gray-900">{{ record.clientName }}</div>
                                        <div class="text-sm text-gray-500">
                                            <span *ngIf="record.clientWebsite; else noWebsite" class="opacity-50">
                                                {{ record.clientWebsite }}
                                            </span>
                                            <ng-template #noWebsite>
                                                <span class="text-transparent">-</span>
                                            </ng-template>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <div class="min-h-[48px] flex items-center">
                                        <div class="text-sm text-gray-900">
                                            {{ record.clientAddress || 'Not specified' }}
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <div class="min-h-[48px] flex items-center">
                                        <div class="text-sm text-gray-900">
                                            {{ record.servicesProvidedByQC || 'Not specified' }}
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <div class="min-h-[48px] flex items-center">
                                        <div class="text-sm text-gray-900">{{ formatDate(record.asOfDate) }}</div>
                                    </div>
                                </td>
                                <td>
                                    <div class="min-h-[48px] flex items-center">
                                        <div class="text-sm text-gray-900">{{ formatDate(record.updatedAt) }}</div>
                                    </div>
                                </td>
                                <td>
                                    <div class="min-h-[48px] flex items-center justify-end">
                                        <p-button
                                            variant="text"
                                            severity="secondary"
                                            size="small"
                                            (click)="onContextMenu($event, record)"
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
    `,
})
export class ClientInformationRecordsComponent {
    allRecords = signal<ClientRecord[]>(mockClientRecords);
    filteredRecords = signal<ClientRecord[]>(mockClientRecords);
    filterForm: FormGroup;

    @ViewChild('cm') cm!: ContextMenu;
    contextMenuItems: MenuItem[] = [];

    statusOptions = [
        { label: 'All Status', value: '' },
        { label: 'Active', value: 'active' },
        { label: 'Archived', value: 'archived' },
    ];

    serviceOptions = [
        { label: 'All Services', value: '' },
        { label: 'QCO Services', value: 'QCO' },
        { label: 'Quality Assurance', value: 'QA' },
        { label: 'Full Compliance', value: 'Full' },
    ];

    constructor(
        private router: Router,
        private fb: FormBuilder,
    ) {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            statusFilter: [''],
            serviceFilter: [''],
        });
        this.filterForm.valueChanges.subscribe(() => {
            this.filterRecords();
        });
    }

    filterRecords(): void {
        let filtered = this.allRecords();

        if (this.filterForm.value.searchTerm) {
            const term = this.filterForm.value.searchTerm.toLowerCase();
            filtered = filtered.filter(
                (record) =>
                    record.clientName.toLowerCase().includes(term) ||
                    record.documentNumber.toLowerCase().includes(term) ||
                    (record.clientWebsite && record.clientWebsite.toLowerCase().includes(term)),
            );
        }

        if (this.filterForm.value.serviceFilter) {
            filtered = filtered.filter(
                (record) =>
                    record.servicesProvidedByQC &&
                    record.servicesProvidedByQC
                        .toLowerCase()
                        .includes(this.filterForm.value.serviceFilter.toLowerCase()),
            );
        }

        this.filteredRecords.set(filtered);
    }

    formatDate(dateString: string): string {
        return new Date(dateString).toLocaleDateString('en-CA');
    }

    createNewRecord(): void {
        this.router.navigate(['/clients/records/new']);
    }

    archiveRecord(record: ClientRecord): void {
        console.log('Archiving record:', record.documentNumber);
    }

    onContextMenu(event: Event, record: ClientRecord): void {
        event.preventDefault();
        event.stopPropagation();

        this.contextMenuItems = [
            {
                label: 'View',
                icon: 'pi pi-eye',
                command: () => {
                    this.router.navigate(['/clients/records', record.recordId]);
                },
            },
            {
                label: 'Edit',
                icon: 'pi pi-pencil',
                command: () => {
                    this.router.navigate(['/clients/records', record.recordId, 'edit']);
                },
            },
            {
                label: 'Archive',
                icon: 'pi pi-trash',
                command: () => {
                    this.archiveRecord(record);
                },
            },
        ];

        this.cm.show(event);
    }
}

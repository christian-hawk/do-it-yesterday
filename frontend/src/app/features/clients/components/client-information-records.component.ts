import { HeaderComponent } from '@/app/shared/components';
import { Component, OnInit, signal, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ContextMenu, ContextMenuModule } from 'primeng/contextmenu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { MenuItem, ConfirmationService, MessageService } from 'primeng/api';
import { ClientRecordsService } from '../../../core/services/client-records.service';
import { ClientInformationRecordResponseDto } from '@qc/shared';
import { ServicesProvidedLabels } from '@qc/shared/enums';
import { PermissionsService, CaslAction, RbacSubjects } from '@/app/shared/services';
import { CanAccessDirective } from '@/app/shared/directives';

type ClientRecord = ClientInformationRecordResponseDto;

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
        ConfirmDialogModule,
        ToastModule,
        CanAccessDirective,
    ],
    template: `
        <qc-header title="Client Information Records">
            <div class="flex gap-4">
                <div *canAccess="'create'; canAccessSubject: 'clients'">
                    <p-button label="Create New Record" (click)="createNewRecord()" />
                </div>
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
                                    <a
                                        [routerLink]="['/clients/records', record.id]"
                                        class="text-lime-600 hover:underline font-medium"
                                    >
                                        {{ record.documentNumber }}
                                    </a>
                                </td>
                                <td>
                                    <div class="font-semibold">{{ record.clientName }}</div>
                                    <a
                                        *ngIf="record.clientWebsite"
                                        [href]="'//' + record.clientWebsite"
                                        target="_blank"
                                        class=" text-neutral-500 hover:underline"
                                    >
                                        {{ record.clientWebsite }}
                                    </a>
                                </td>
                                <td>{{ record.clientAddress }}</td>
                                <td>{{ getServicesProvidedLabel(record.servicesProvidedByQc) }}</td>
                                <td>{{ formatDate(record.asOfDate) }}</td>
                                <td>{{ formatDate(record.updatedAt) }}</td>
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
        <p-confirmDialog />
        <p-toast position="bottom-right" />
    `,
})
export class ClientInformationRecordsComponent implements OnInit {
    allRecords = signal<ClientRecord[]>([]);
    filteredRecords = signal<ClientRecord[]>([]);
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

    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);
    private permissionsService = inject(PermissionsService);

    constructor(
        private router: Router,
        private fb: FormBuilder,
        private clientRecordsService: ClientRecordsService,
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

    ngOnInit(): void {
        this.loadRecords();
    }

    loadRecords(): void {
        this.clientRecordsService.getClientRecords().subscribe((response) => {
            this.allRecords.set(response.data);
            this.filteredRecords.set(response.data);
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
                    record.servicesProvidedByQc &&
                    record.servicesProvidedByQc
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

    deleteRecord(record: ClientRecord): void {
        this.confirmationService.confirm({
            message: `Are you sure you want to delete the record "${record.documentNumber}" for ${record.clientName}? This action cannot be undone.`,
            header: 'Confirm Delete',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.clientRecordsService.deleteClientRecord(record.id).subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Record Deleted',
                            detail: 'The record has been successfully deleted.',
                        });
                        this.loadRecords();
                    },
                    error: (error) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Delete Error',
                            detail: 'Failed to delete the record. Please try again.',
                        });
                        console.error('Delete error:', error);
                    },
                });
            },
        });
    }

    getServicesProvidedLabel(type: string): string {
        return ServicesProvidedLabels[type as keyof typeof ServicesProvidedLabels] || type || 'Not specified';
    }

    onContextMenu(event: Event, record: ClientRecord): void {
        event.preventDefault();
        event.stopPropagation();

        const menuItems: MenuItem[] = [];

        // Always show View option (everyone can read)
        menuItems.push({
            label: 'View',
            icon: 'pi pi-eye',
            command: () => {
                this.router.navigate(['/clients/records', record.id]);
            },
        });

        // Show Edit option if user can update clients
        if (this.permissionsService.can(CaslAction.Update, RbacSubjects.CLIENTS)) {
            menuItems.push({
                label: 'Edit',
                icon: 'pi pi-pencil',
                command: () => {
                    this.router.navigate(['/clients/records', record.id, 'edit']);
                },
            });
        }

        // Show Delete option if user can delete clients
        if (this.permissionsService.can(CaslAction.Delete, RbacSubjects.CLIENTS)) {
            menuItems.push({
                label: 'Delete',
                icon: 'pi pi-trash',
                command: () => {
                    this.deleteRecord(record);
                },
            });
        }

        this.contextMenuItems = menuItems;
        this.cm.show(event);
    }
}

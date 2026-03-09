import { HeaderComponent } from '@/app/shared/components';
import { Component, OnInit, OnDestroy, signal, ViewChild, inject } from '@angular/core';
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
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TagModule } from 'primeng/tag';
import { ClientRecordsService } from '../../../core/services/client-records.service';
import { MLJobStatusService } from '../../../core/services/ml-job-status.service';
import { ClientInformationRecordResponseDto } from '@qc/shared';
import { ServicesProvidedLabels } from '@qc/shared/enums';
import { PermissionsService, CaslAction, RbacSubjects } from '@/app/shared/services';
import { CanAccessDirective } from '@/app/shared/directives';
import { InProcessDocument } from '@/app/shared/types';
import { Subscription } from 'rxjs';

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
        ProgressSpinnerModule,
        TagModule,
    ],
    template: `
        <qc-header title="Client Information Records">
            <div class="flex gap-4">
                <div *canAccess="'create'" canAccessSubject="'clients'">
                    <p-button
                        label="Import CIR"
                        icon="pi pi-upload"
                        (click)="importCir()"
                        severity="secondary"
                        variant="outlined"
                    />
                </div>
                <div *canAccess="'create'" canAccessSubject="'clients'">
                    <p-button
                        label="Create New Record"
                        icon="pi pi-plus"
                        (click)="createNewRecord()"
                    />
                </div>
            </div>
        </qc-header>

        <!-- In-Process Documents Banner -->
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
                                <th>Status</th>
                                <th>Version</th>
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
                                <td>
                                    <span
                                        *ngIf="record.deletedAt == null"
                                        class="inline-flex items-center px-2.5 py-0.5 rounded-sm text-xs font-medium bg-green-100 text-green-800"
                                    >
                                        Active
                                    </span>
                                    <span
                                        *ngIf="record.deletedAt != null"
                                        class="inline-flex items-center px-2.5 py-0.5 rounded-sm text-xs font-medium bg-red-100 text-red-800"
                                    >
                                        Archived
                                    </span>
                                </td>
                                <td>
                                    <div class="flex items-center gap-2">
                                        <span class="font-mono text-sm font-semibold text-gray-700">
                                            v{{ record.versionString || '1.0' }}
                                        </span>
                                    </div>
                                </td>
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
export class ClientInformationRecordsComponent implements OnInit, OnDestroy {
    allRecords = signal<ClientRecord[]>([]);
    filteredRecords = signal<ClientRecord[]>([]);
    inProcessDocuments = signal<InProcessDocument[]>([]);
    syncingDocumentId = signal<string | null>(null);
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

    private pollingSubscription?: Subscription;
    private statusChangeSubscription?: Subscription;
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);
    private permissionsService = inject(PermissionsService);
    protected mlJobStatusService = inject(MLJobStatusService);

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
        this.startPollingForInProcessDocuments();
        this.subscribeToStatusChanges();
    }

    ngOnDestroy(): void {
        this.stopPolling();
        this.statusChangeSubscription?.unsubscribe();
    }

    private startPollingForInProcessDocuments(): void {
        this.pollingSubscription = this.mlJobStatusService
            .startPolling('CIR')
            .subscribe({
                next: (documents) => {
                    this.inProcessDocuments.set(documents);
                },
                error: (error) => {
                    console.error('Error polling for in-process documents:', error);
                }
            });
    }

    private stopPolling(): void {
        this.mlJobStatusService.stopPolling();
        this.pollingSubscription?.unsubscribe();
    }

    private subscribeToStatusChanges(): void {
        this.statusChangeSubscription = this.mlJobStatusService.onDocumentStatusChanged$.subscribe({
            next: ({ documentId, status }) => {
                // Show toast notification based on status
                if (status.mlJobStatus === 'COMPLETED') {
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Document Processed',
                        detail: `Document processing completed successfully${status.confidence ? ` (${status.confidence.toFixed(1)}% confidence)` : ''}`,
                        life: 5000,
                    });
                    // Reload records to show the newly created record
                    this.loadRecords();
                } else if (status.mlJobStatus === 'FAILED' || status.mlJobStatus === 'REJECTED') {
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Processing Failed',
                        detail: status.mlErrorMessage || 'Document processing failed. Please try again.',
                        life: 7000,
                    });
                }
            }
        });
    }

    syncDocumentStatus(documentId: string): void {
        this.syncingDocumentId.set(documentId);
        this.mlJobStatusService.syncDocumentStatus(documentId, 'CIR').subscribe({
            next: (status) => {
                this.syncingDocumentId.set(null);
                this.messageService.add({
                    severity: 'info',
                    summary: 'Status Updated',
                    detail: `Document status: ${this.mlJobStatusService.getStatusLabel(status.mlJobStatus)}`,
                    life: 3000,
                });

                // If terminal state, refresh the in-process list
                if (this.mlJobStatusService.isTerminal(status.mlJobStatus)) {
                    this.loadRecords();
                }
            },
            error: (error) => {
                this.syncingDocumentId.set(null);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Sync Failed',
                    detail: 'Failed to sync document status. Please try again.',
                    life: 5000,
                });
                console.error('Error syncing document status:', error);
            }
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

    loadRecords(): void {
        this.clientRecordsService.getClientRecords(1, 100, true).subscribe((response) => {
            this.allRecords.set(response.data);
            this.filterRecords();
        });
    }

    filterRecords(): void {
        let filtered = this.allRecords();

        if (this.filterForm.value.statusFilter) {
            const status = this.filterForm.value.statusFilter;
            if (status === 'active') {
                filtered = filtered.filter((record: any) => record.deletedAt == null);
            } else if (status === 'archived') {
                filtered = filtered.filter((record: any) => record.deletedAt != null);
            }
        }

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

    importCir(): void {
        this.router.navigate(['/clients/records/import']);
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

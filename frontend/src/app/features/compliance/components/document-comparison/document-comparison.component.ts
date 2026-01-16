import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule, CheckboxChangeEvent } from 'primeng/checkbox';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import {
    DocumentComparisonService,
    DocumentComparisonResponseDto,
} from '@/app/core/services/document-comparison.service';
import { HeaderComponent } from '@/app/shared/components';
import { DOCUMENT_TYPES } from '../../../../core/constants/document-types.const';

@Component({
    selector: 'qc-document-comparison',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        FormsModule,
        RouterLink,
        TableModule,
        ButtonModule,
        InputTextModule,
        DropdownModule,
        CheckboxModule,
        ToastModule,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Document Comparison & Audit">
            <div class="flex gap-4">
                <p-button
                    *ngIf="selectedDocuments().length >= 2"
                    label="Compare Selected ({{ selectedDocuments().length }})"
                    icon="pi pi-clone"
                    (click)="compareSelected()"
                    severity="primary"
                />
            </div>
        </qc-header>

        <div class="p-10">
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6">
                    <form [formGroup]="filterForm">
                        <div class="mb-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div class="flex-1">
                                <label class="block text-sm font-medium text-gray-700 mb-2">Search</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search documents, products, organizations..."
                                    class="w-full"
                                    formControlName="search"
                                />
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-gray-700 mb-2">Document Type</label>
                                <p-dropdown
                                    [options]="documentTypes"
                                    formControlName="specificationType"
                                    optionLabel="label"
                                    optionValue="value"
                                    placeholder="All Types"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-gray-700 mb-2">Has Attachment</label>
                                <p-dropdown
                                    [options]="filePathOptions"
                                    formControlName="hasFilePath"
                                    optionLabel="label"
                                    optionValue="value"
                                    placeholder="All"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div class="flex items-end">
                                <p-button
                                    label="Reset Filters"
                                    icon="pi pi-filter-slash"
                                    (click)="resetFilters()"
                                    severity="secondary"
                                    variant="outlined"
                                    styleClass="w-full"
                                />
                            </div>
                        </div>
                    </form>

                    <p-table
                        [value]="documents()"
                        [lazy]="true"
                        [paginator]="true"
                        [rows]="pageSize()"
                        [totalRecords]="totalRecords()"
                        [loading]="loading()"
                        [first]="first()"
                        (onLazyLoad)="onPageChange($event)"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} documents"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th style="width: 3rem">
                                    <p-checkbox
                                        [(ngModel)]="selectAll"
                                        [binary]="true"
                                        (onChange)="onSelectAllChange($event)"
                                        [ngModelOptions]="{ standalone: true }"
                                    />
                                </th>
                                <th>Document Number</th>
                                <th>Type</th>
                                <th>Product</th>
                                <th>Organizations</th>
                                <th>Source Org</th>
                                <th>Revision</th>
                                <!-- <th>Effective Date</th> -->
                                <th>File Path</th>
                            </tr>
                        </ng-template>
                        <ng-template pTemplate="body" let-doc>
                            <tr>
                                <td>
                                    <p-checkbox
                                        [(ngModel)]="doc.selected"
                                        [binary]="true"
                                        (onChange)="onDocumentSelectionChange()"
                                        [ngModelOptions]="{ standalone: true }"
                                    />
                                </td>
                                <td>
                                    <span class="font-medium">{{ doc.documentNumber }}</span>
                                </td>
                                <td>{{ doc.specificationType }}</td>
                                <td>
                                    <a
                                        [routerLink]="['/mpd/products', doc.productId]"
                                        class="text-lime-600 hover:underline"
                                    >
                                        {{ doc.productName }}
                                    </a>
                                    <div class="text-sm text-gray-500" *ngIf="doc.clientProductNumber">
                                        {{ doc.clientProductNumber }}
                                    </div>
                                </td>
                                <td>
                                    <div class="text-sm">
                                        <span *ngIf="doc.organizationNames.length === 0" class="text-gray-400">
                                            No organizations
                                        </span>
                                        <span *ngIf="doc.organizationNames.length > 0">
                                            {{ doc.organizationNames.join(', ') }}
                                        </span>
                                    </div>
                                </td>
                                <td>
                                    <span [class.text-gray-400]="!doc.sourceOrganizationName">
                                        {{ doc.sourceOrganizationName || '-' }}
                                    </span>
                                </td>
                                <td>
                                    <span [class.text-gray-400]="!doc.revision">
                                        {{ doc.revision || '-' }}
                                    </span>
                                </td>
                                <!-- <td>
                                    <span [class.text-gray-400]="!doc.effectiveDate">
                                        {{ doc.effectiveDate ? formatDate(doc.effectiveDate) : '-' }}
                                    </span>
                                </td> -->
                                <td>
                                    <span
                                        *ngIf="doc.filePathOrReference"
                                        class="text-lime-600 font-medium"
                                        [title]="doc.filePathOrReference"
                                    >
                                        <i class="pi pi-file-pdf"></i> Available
                                    </span>
                                    <span *ngIf="!doc.filePathOrReference" class="text-gray-400">No file</span>
                                </td>
                            </tr>
                        </ng-template>
                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="8" class="text-center py-8 text-gray-500">
                                    No documents found. Try adjusting your filters.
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
export class DocumentComparisonComponent implements OnInit {
    private documentService = inject(DocumentComparisonService);
    private messageService = inject(MessageService);
    private router = inject(Router);
    private fb = inject(FormBuilder);

    documents = signal<(DocumentComparisonResponseDto & { selected?: boolean })[]>([]);
    selectedDocuments = signal<DocumentComparisonResponseDto[]>([]);
    loading = signal(false);
    totalRecords = signal(0);
    pageSize = signal(20);
    first = signal(0);
    selectAll = false;

    filterForm!: FormGroup;

    documentTypes = DOCUMENT_TYPES;

    filePathOptions = [
        { label: 'Yes', value: true },
        { label: 'No', value: false },
    ];

    ngOnInit(): void {
        this.initFilterForm();
        this.setupFilterListeners();
        this.loadDocuments();
    }

    private initFilterForm(): void {
        this.filterForm = this.fb.group({
            search: [''],
            specificationType: [null],
            hasFilePath: [null],
        });
    }

    private setupFilterListeners(): void {
        this.filterForm
            .get('search')
            ?.valueChanges.pipe(debounceTime(300), distinctUntilChanged())
            .subscribe(() => {
                this.first.set(0);
                // Use setTimeout to ensure form value is updated before loading
                setTimeout(() => this.loadDocuments(), 0);
            });

        this.filterForm.get('specificationType')?.valueChanges.subscribe(() => {
            this.first.set(0);
            // Use setTimeout to ensure form value is updated before loading
            setTimeout(() => this.loadDocuments(), 0);
        });

        this.filterForm.get('hasFilePath')?.valueChanges.subscribe(() => {
            this.first.set(0);
            // Use setTimeout to ensure form value is updated before loading
            setTimeout(() => this.loadDocuments(), 0);
        });
    }

    private loadDocuments(): void {
        this.loading.set(true);
        const page = Math.floor(this.first() / this.pageSize()) + 1;

        const query = {
            page,
            limit: this.pageSize(),
            search: this.filterForm.value.search || undefined,
            specificationType: this.filterForm.value.specificationType || undefined,
            hasFilePath: this.filterForm.value.hasFilePath,
        };

        this.documentService.getDocuments(query).subscribe({
            next: (response) => {
                this.documents.set(
                    response.items.map((item) => ({
                        ...item,
                        selected: false,
                    })),
                );
                this.totalRecords.set(response.meta.totalCount);
                this.loading.set(false);
            },
            error: (error) => {
                console.error('Error loading documents:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load documents',
                });
                this.loading.set(false);
            },
        });
    }

    onPageChange(event: TableLazyLoadEvent): void {
        this.first.set(event.first ?? 0);
        this.pageSize.set(event.rows ?? 20);
        this.loadDocuments();
    }

    onSelectAllChange(event: CheckboxChangeEvent): void {
        const docs = this.documents();
        docs.forEach((doc) => (doc.selected = event.checked ?? false));
        this.documents.set([...docs]);
        this.updateSelectedDocuments();
    }

    onDocumentSelectionChange(): void {
        this.updateSelectedDocuments();
        const docs = this.documents();
        this.selectAll = docs.length > 0 && docs.every((doc) => doc.selected);
    }

    private updateSelectedDocuments(): void {
        const selected = this.documents().filter((doc) => doc.selected);
        this.selectedDocuments.set(selected);
    }

    compareSelected(): void {
        const selected = this.selectedDocuments();
        if (selected.length < 2) {
            this.messageService.add({
                severity: 'warn',
                summary: 'Warning',
                detail: 'Please select at least 2 documents to compare',
            });
            return;
        }

        const ids = selected.map((doc) => doc.id);
        this.router.navigate(['/compliance/document-comparison/compare'], {
            queryParams: { ids: ids.join(',') },
        });
    }

    resetFilters(): void {
        this.filterForm.reset();
        this.first.set(0);
        this.loadDocuments();
    }

    formatDate(date: Date | string): string {
        if (!date) return '-';
        const d = new Date(date);
        return d.toLocaleDateString();
    }
}


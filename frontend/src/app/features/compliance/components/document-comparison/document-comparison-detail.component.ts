import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import {
    DocumentComparisonService,
    DocumentComparisonResponseDto,
} from '@/app/core/services/document-comparison.service';
import { HeaderComponent } from '@/app/shared/components';

@Component({
    selector: 'qc-document-comparison-detail',
    standalone: true,
    imports: [CommonModule, ButtonModule, CardModule, ToastModule, HeaderComponent, RouterLink],
    providers: [MessageService],
    template: `
        <qc-header title="Document Comparison">
            <div class="flex gap-4">
                <p-button
                    label="Back to List"
                    icon="pi pi-arrow-left"
                    (click)="goBack()"
                    severity="secondary"
                    variant="outlined"
                />
            </div>
        </qc-header>

        <div class="p-10">
            <div *ngIf="loading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-600"></div>
            </div>

            <div *ngIf="!loading() && documents().length === 0" class="text-center py-8 text-gray-500">
                No documents selected for comparison.
            </div>

            <div *ngIf="!loading() && documents().length > 0" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                <div *ngFor="let doc of documents(); let i = index" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <div class="bg-lime-50 border-b border-lime-200 p-4">
                        <h3 class="text-lg font-semibold text-gray-900">Document {{ i + 1 }}</h3>
                    </div>
                    <div class="p-6 space-y-4">
                        <div>
                            <label class="text-xs font-medium text-gray-500 uppercase">Document Number</label>
                            <div class="text-base font-semibold text-gray-900 mt-1">{{ doc.documentNumber }}</div>
                        </div>

                        <div>
                            <label class="text-xs font-medium text-gray-500 uppercase">Document Type</label>
                            <div class="text-base text-gray-900 mt-1">{{ doc.specificationType }}</div>
                        </div>

                        <div>
                            <label class="text-xs font-medium text-gray-500 uppercase">Product</label>
                            <div class="text-base mt-1">
                                <a [routerLink]="['/mpd/products', doc.productId]" class="text-lime-600 hover:underline font-medium">
                                    {{ doc.productName }}
                                </a>
                                <div class="text-sm text-gray-500" *ngIf="doc.clientProductNumber">
                                    Product #: {{ doc.clientProductNumber }}
                                </div>
                            </div>
                        </div>

                        <div>
                            <label class="text-xs font-medium text-gray-500 uppercase">Organizations</label>
                            <div class="text-base text-gray-900 mt-1">
                                <div *ngIf="doc.organizationNames.length === 0" class="text-gray-400 italic">
                                    No organizations
                                </div>
                                <ul *ngIf="doc.organizationNames.length > 0" class="list-disc list-inside space-y-1">
                                    <li *ngFor="let org of doc.organizationNames">{{ org }}</li>
                                </ul>
                            </div>
                        </div>

                        <div *ngIf="doc.sourceOrganizationName">
                            <label class="text-xs font-medium text-gray-500 uppercase">Source Organization</label>
                            <div class="text-base text-gray-900 mt-1">{{ doc.sourceOrganizationName }}</div>
                        </div>

                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-xs font-medium text-gray-500 uppercase">Revision</label>
                                <div class="text-base text-gray-900 mt-1" [class.text-gray-400]="!doc.revision">
                                    {{ doc.revision || 'N/A' }}
                                </div>
                            </div>
                            <div>
                                <label class="text-xs font-medium text-gray-500 uppercase">Revision Date</label>
                                <div class="text-base text-gray-900 mt-1" [class.text-gray-400]="!doc.revisionDate">
                                    {{ doc.revisionDate ? formatDate(doc.revisionDate) : 'N/A' }}
                                </div>
                            </div>
                        </div>

                        <!-- <div>
                            <label class="text-xs font-medium text-gray-500 uppercase">Effective Date</label>
                            <div class="text-base text-gray-900 mt-1" [class.text-gray-400]="!doc.effectiveDate">
                                {{ doc.effectiveDate ? formatDate(doc.effectiveDate) : 'N/A' }}
                            </div>
                        </div> -->

                        <div *ngIf="doc.description">
                            <label class="text-xs font-medium text-gray-500 uppercase">Description</label>
                            <div class="text-base text-gray-900 mt-1">{{ doc.description }}</div>
                        </div>

                        <div *ngIf="doc.relatedSpecQty">
                            <label class="text-xs font-medium text-gray-500 uppercase">Related Spec Qty</label>
                            <div class="text-base text-gray-900 mt-1">{{ doc.relatedSpecQty }}</div>
                        </div>

                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="text-xs font-medium text-gray-500 uppercase">Master Spec</label>
                                <div class="text-base mt-1">
                                    <span
                                        [class]="
                                            doc.isMaster
                                                ? 'inline-flex px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800'
                                                : 'text-gray-400'
                                        "
                                    >
                                        {{ doc.isMaster ? 'Yes' : 'No' }}
                                    </span>
                                </div>
                            </div>
                            <div>
                                <label class="text-xs font-medium text-gray-500 uppercase">Current Version</label>
                                <div class="text-base mt-1">
                                    <span
                                        [class]="
                                            doc.isCurrentVersion
                                                ? 'inline-flex px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800'
                                                : 'text-gray-400'
                                        "
                                    >
                                        {{ doc.isCurrentVersion ? 'Yes' : 'No' }}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label class="text-xs font-medium text-gray-500 uppercase">File Path / Reference</label>
                            <div class="text-base mt-1">
                                <div *ngIf="doc.filePathOrReference" class="flex items-center gap-2">
                                    <i class="pi pi-file-pdf text-lime-600"></i>
                                    <span class="text-sm text-gray-900 break-all">{{ doc.filePathOrReference }}</span>
                                </div>
                                <span *ngIf="!doc.filePathOrReference" class="text-gray-400 italic">No file reference</span>
                            </div>
                        </div>

                        <div>
                            <label class="text-xs font-medium text-gray-500 uppercase">Regulatory Review Required</label>
                            <div class="text-base mt-1">
                                <span
                                    [class]="
                                        doc.regulatoryReviewRequired
                                            ? 'inline-flex px-2 py-1 text-xs font-medium rounded-full bg-yellow-100 text-yellow-800'
                                            : 'text-gray-400'
                                    "
                                >
                                    {{ doc.regulatoryReviewRequired ? 'Yes' : 'No' }}
                                </span>
                            </div>
                        </div>

                        <div class="pt-4 border-t border-gray-200">
                            <div class="text-xs text-gray-500">
                                <div>Created: {{ formatDate(doc.createdAt) }}</div>
                                <div>Updated: {{ formatDate(doc.updatedAt) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div *ngIf="!loading() && documents().length > 0" class="mt-8 border-1 border-neutral-150 rounded-lg p-6">
                <h3 class="text-lg font-semibold text-gray-900 mb-4">Comparison Summary</h3>
                <div class="space-y-4">
                    <div>
                        <label class="text-sm font-medium text-gray-700">Document Types:</label>
                        <div class="text-sm text-gray-900 mt-1">
                            {{ getUniqueValues('specificationType').join(', ') }}
                        </div>
                    </div>
                    <div>
                        <label class="text-sm font-medium text-gray-700">Products:</label>
                        <div class="text-sm text-gray-900 mt-1">
                            {{ getUniqueValues('productName').join(', ') }}
                        </div>
                    </div>
                    <div>
                        <label class="text-sm font-medium text-gray-700">Organizations (across all documents):</label>
                        <div class="text-sm text-gray-900 mt-1">
                            {{ getAllOrganizations().join(', ') }}
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class DocumentComparisonDetailComponent implements OnInit {
    private documentService = inject(DocumentComparisonService);
    private messageService = inject(MessageService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);

    documents = signal<DocumentComparisonResponseDto[]>([]);
    loading = signal(true);

    ngOnInit(): void {
        this.route.queryParams.subscribe((params) => {
            const ids = params['ids'];
            if (!ids) {
                this.messageService.add({
                    severity: 'warn',
                    summary: 'Warning',
                    detail: 'No documents selected for comparison',
                });
                this.loading.set(false);
                return;
            }

            const documentIds = ids.split(',');
            this.loadDocuments(documentIds);
        });
    }

    private loadDocuments(ids: string[]): void {
        this.loading.set(true);

        // Load each document individually
        const requests = ids.map((id) =>
            this.documentService.getDocuments({ productId: id, limit: 100 }),
        );

        // For this implementation, we'll load all documents and filter by ID
        // A more efficient approach would be to have a dedicated endpoint that accepts multiple IDs
        this.documentService.getDocuments({ limit: 100 }).subscribe({
            next: (response) => {
                const selectedDocs = response.items.filter((doc) => ids.includes(doc.id));
                this.documents.set(selectedDocs);
                this.loading.set(false);

                if (selectedDocs.length === 0) {
                    this.messageService.add({
                        severity: 'warn',
                        summary: 'Warning',
                        detail: 'Selected documents not found',
                    });
                }
            },
            error: (error) => {
                console.error('Error loading documents:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load documents for comparison',
                });
                this.loading.set(false);
            },
        });
    }

    goBack(): void {
        this.router.navigate(['/compliance/document-comparison']);
    }

    formatDate(date: Date | string): string {
        if (!date) return '-';
        const d = new Date(date);
        return d.toLocaleDateString();
    }

    getUniqueValues(field: keyof DocumentComparisonResponseDto): string[] {
        const values = this.documents().map((doc) => doc[field] as string);
        return [...new Set(values)].filter(Boolean);
    }

    getAllOrganizations(): string[] {
        const allOrgs = this.documents().flatMap((doc) => doc.organizationNames);
        return [...new Set(allOrgs)].sort();
    }
}


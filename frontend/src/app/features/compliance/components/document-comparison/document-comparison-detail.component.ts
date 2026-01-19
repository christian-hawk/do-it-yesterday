import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ToastModule } from 'primeng/toast';
import { TabViewModule } from 'primeng/tabview';
import { MessageService } from 'primeng/api';
import {
    DocumentComparisonService,
    DocumentComparisonResponseDto,
    ComparisonResult,
} from '@/app/core/services/document-comparison.service';
import { HeaderComponent } from '@/app/shared/components';

@Component({
    selector: 'qc-document-comparison-detail',
    standalone: true,
    imports: [CommonModule, ButtonModule, CardModule, ToastModule, TabViewModule, HeaderComponent, RouterLink],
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

            <div *ngIf="!loading() && documents().length > 0" class="space-y-6">
                <!-- AI Summary Section -->
                <div *ngIf="comparisonResult()" class="border-1 border-neutral-150 rounded-lg p-6 bg-gradient-to-r from-lime-50 to-white shadow-sm">
                    <div class="flex items-start gap-4">
                        <div class="flex-shrink-0 w-12 h-12 bg-lime-500 rounded-full flex items-center justify-center">
                            <i class="pi pi-sparkles text-white text-xl"></i>
                        </div>
                        <div class="flex-1">
                            <h3 class="text-lg font-semibold text-gray-900 mb-2 flex items-center gap-2">
                                AI-Powered Analysis
                                <span class="text-xs bg-lime-100 text-lime-700 px-2 py-1 rounded-full font-medium">Powered by Gemini 2.0 Flash</span>
                            </h3>
                            <p class="text-gray-700 leading-relaxed">{{ comparisonResult()!.aiSummary }}</p>

                            <div *ngIf="comparisonResult()!.keyDifferences.length > 0" class="mt-4">
                                <h4 class="text-sm font-semibold text-gray-800 mb-2">🔍 Key Differences:</h4>
                                <ul class="space-y-1">
                                    <li *ngFor="let diff of comparisonResult()!.keyDifferences" class="text-sm text-gray-700 flex items-start gap-2">
                                        <span class="text-red-500 flex-shrink-0 mt-1">•</span>
                                        <span>{{ diff }}</span>
                                    </li>
                                </ul>
                            </div>

                            <div *ngIf="comparisonResult()!.recommendations.length > 0" class="mt-4">
                                <h4 class="text-sm font-semibold text-gray-800 mb-2">💡 Recommendations:</h4>
                                <ul class="space-y-1">
                                    <li *ngFor="let rec of comparisonResult()!.recommendations" class="text-sm text-gray-700 flex items-start gap-2">
                                        <span class="text-lime-600 flex-shrink-0 mt-1">✓</span>
                                        <span>{{ rec }}</span>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Tabs for different views -->
                <p-tabView>
                    <!-- Field-by-Field Comparison Tab -->
                    <p-tabPanel header="Field-by-Field Comparison" leftIcon="pi pi-list">
                        <div *ngIf="comparisonResult()" class="space-y-2">
                            <div *ngFor="let comparison of comparisonResult()!.fieldComparisons"
                                 class="border-1 rounded-lg p-4"
                                 [ngClass]="{
                                     'border-gray-200 bg-white': comparison.status === 'identical',
                                     'border-amber-200 bg-amber-50': comparison.status === 'different'
                                 }">
                                <div class="flex items-start justify-between">
                                    <div class="flex-1">
                                        <div class="flex items-center gap-2 mb-2">
                                            <span class="font-semibold text-gray-900">{{ comparison.field }}</span>
                                            <span *ngIf="comparison.status === 'identical'" class="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
                                                <i class="pi pi-check"></i> Identical
                                            </span>
                                            <span *ngIf="comparison.status === 'different'" class="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-full">
                                                <i class="pi pi-exclamation-triangle"></i> Different
                                            </span>
                                        </div>

                                        <div class="grid grid-cols-2 gap-4">
                                            <div>
                                                <label class="text-xs text-gray-500 uppercase">Document 1</label>
                                                <div class="text-sm text-gray-900 mt-1">{{ formatValue(comparison.doc1Value) }}</div>
                                            </div>
                                            <div>
                                                <label class="text-xs text-gray-500 uppercase">Document 2</label>
                                                <div class="text-sm text-gray-900 mt-1">{{ formatValue(comparison.doc2Value) }}</div>
                                            </div>
                                        </div>

                                        <div *ngIf="comparison.difference" class="mt-2 text-sm text-amber-700 bg-amber-100 p-2 rounded">
                                            <i class="pi pi-info-circle"></i> {{ comparison.difference }}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </p-tabPanel>

                    <!-- Document Details Tab -->
                    <p-tabPanel header="Document Details" leftIcon="pi pi-file">
                        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div *ngFor="let doc of documents(); let i = index" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-sm">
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

                                    <div *ngIf="doc.description">
                                        <label class="text-xs font-medium text-gray-500 uppercase">Description</label>
                                        <div class="text-base text-gray-900 mt-1">{{ doc.description }}</div>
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
                    </p-tabPanel>
                </p-tabView>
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
    comparisonResult = signal<ComparisonResult | null>(null);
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

        forkJoin({
            documents: this.documentService.getDocuments({ ids }),
            comparison: this.documentService.compareDocuments(ids),
        }).subscribe({
            next: ({ documents, comparison }) => {
                this.documents.set(documents.items);
                this.comparisonResult.set(comparison);
                this.loading.set(false);

                if (documents.items.length === 0) {
                    this.messageService.add({
                        severity: 'warn',
                        summary: 'Warning',
                        detail: 'Selected documents not found',
                    });
                }
            },
            error: (error) => {
                console.error('Error loading comparison:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load document comparison',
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

    formatValue(value: any): string {
        if (value === null || value === undefined) return 'Not specified';
        if (value instanceof Date) return this.formatDate(value);
        if (typeof value === 'boolean') return value ? 'Yes' : 'No';
        return String(value);
    }
}

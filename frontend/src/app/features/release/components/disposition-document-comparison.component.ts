import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { HeaderComponent } from '@/app/shared/components';
import { APP_CONFIG } from '@/environments/environment';

interface ParsedField {
    id: string;
    fieldKey: string;
    valueText: string | null;
    valueNumber: number | null;
    valueBoolean: boolean | null;
    valueDate: string | null;
    confidence: number | null;
}

interface DocumentMetadata {
    id: string;
    filename: string;
    type: string;
    storageUri: string | null;
    confidence: number | null;
    parsedFields?: ParsedField[];
}

interface ComparisonResult {
    document1: DocumentMetadata;
    document2: DocumentMetadata;
    aiSummary: string;
    keyDifferences: string[];
    recommendations: string[];
}

@Component({
    selector: 'qc-disposition-document-comparison',
    standalone: true,
    imports: [CommonModule, ButtonModule, ToastModule, HeaderComponent],
    providers: [MessageService],
    template: `
        <qc-header title="Document Comparison">
            <div class="flex gap-4">
                <p-button
                    label="Back to Disposition"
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

            <div *ngIf="!loading() && !comparisonResult()" class="text-center py-8 text-gray-500">
                Failed to load comparison results.
            </div>

            <div *ngIf="!loading() && comparisonResult()" class="space-y-6">
                <!-- Side-by-Side Document Details -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <!-- Document 1 -->
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-sm">
                        <div class="bg-lime-50 border-b border-lime-200 p-4">
                            <h3 class="text-lg font-semibold text-gray-900">Document 1</h3>
                        </div>
                        <div class="p-6 space-y-4">
                            <div>
                                <label class="text-xs font-medium text-gray-500 uppercase">Filename</label>
                                <div class="text-base font-semibold text-gray-900 mt-1">{{ document1Details()?.filename || 'Loading...' }}</div>
                            </div>

                            <div>
                                <label class="text-xs font-medium text-gray-500 uppercase">Document Type</label>
                                <div class="text-base text-gray-900 mt-1">
                                    <span class="inline-block bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm">
                                        {{ document1Details()?.type || 'Unknown' }}
                                    </span>
                                </div>
                            </div>

                            <div *ngIf="document1Details()?.confidence !== null">
                                <label class="text-xs font-medium text-gray-500 uppercase">Confidence Score</label>
                                <div class="text-base text-gray-900 mt-1">
                                    {{ (document1Details()!.confidence! * 100).toFixed(1) }}%
                                </div>
                            </div>

                            <!-- Parsed Fields -->
                            <div *ngIf="document1Fields().length > 0" class="pt-4 border-t border-gray-200">
                                <h4 class="text-sm font-semibold text-gray-700 mb-3">Extracted Fields ({{ document1Fields().length }})</h4>
                                <div class="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                                    <div *ngFor="let field of document1Fields()" class="border-1 border-gray-200 rounded p-3 bg-gray-50">
                                        <label class="text-xs font-medium text-gray-500 uppercase block mb-1">{{ formatFieldKey(field.fieldKey) }}</label>
                                        <div class="text-sm text-gray-900">{{ getFieldValue(field) }}</div>
                                        <div *ngIf="field.confidence !== null" class="text-xs text-gray-500 mt-1">
                                            Confidence: {{ (field.confidence * 100).toFixed(1) }}%
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div *ngIf="document1Fields().length === 0" class="pt-4 border-t border-gray-200">
                                <p class="text-sm text-gray-500 italic">No parsed fields available</p>
                            </div>

                            <div class="pt-4 border-t border-gray-200">
                                <button
                                    class="w-full px-4 py-3 bg-lime-600 text-white rounded-lg hover:bg-lime-700 transition-colors flex items-center justify-center gap-2"
                                    (click)="downloadDocument(document1Details()?.id || '', document1Details()?.filename || '')">
                                    <i class="pi pi-download"></i>
                                    <span>Download Document</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- Document 2 -->
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-sm">
                        <div class="bg-purple-50 border-b border-purple-200 p-4">
                            <h3 class="text-lg font-semibold text-gray-900">Document 2</h3>
                        </div>
                        <div class="p-6 space-y-4">
                            <div>
                                <label class="text-xs font-medium text-gray-500 uppercase">Filename</label>
                                <div class="text-base font-semibold text-gray-900 mt-1">{{ document2Details()?.filename || 'Loading...' }}</div>
                            </div>

                            <div>
                                <label class="text-xs font-medium text-gray-500 uppercase">Document Type</label>
                                <div class="text-base text-gray-900 mt-1">
                                    <span class="inline-block bg-purple-100 text-purple-700 px-3 py-1 rounded-full text-sm">
                                        {{ document2Details()?.type || 'Unknown' }}
                                    </span>
                                </div>
                            </div>

                            <div *ngIf="document2Details()?.confidence !== null">
                                <label class="text-xs font-medium text-gray-500 uppercase">Confidence Score</label>
                                <div class="text-base text-gray-900 mt-1">
                                    {{ (document2Details()!.confidence! * 100).toFixed(1) }}%
                                </div>
                            </div>

                            <!-- Parsed Fields -->
                            <div *ngIf="document2Fields().length > 0" class="pt-4 border-t border-gray-200">
                                <h4 class="text-sm font-semibold text-gray-700 mb-3">Extracted Fields ({{ document2Fields().length }})</h4>
                                <div class="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                                    <div *ngFor="let field of document2Fields()" class="border-1 border-gray-200 rounded p-3 bg-gray-50">
                                        <label class="text-xs font-medium text-gray-500 uppercase block mb-1">{{ formatFieldKey(field.fieldKey) }}</label>
                                        <div class="text-sm text-gray-900">{{ getFieldValue(field) }}</div>
                                        <div *ngIf="field.confidence !== null" class="text-xs text-gray-500 mt-1">
                                            Confidence: {{ (field.confidence * 100).toFixed(1) }}%
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div *ngIf="document2Fields().length === 0" class="pt-4 border-t border-gray-200">
                                <p class="text-sm text-gray-500 italic">No parsed fields available</p>
                            </div>

                            <div class="pt-4 border-t border-gray-200">
                                <button
                                    class="w-full px-4 py-3 bg-lime-600 text-white rounded-lg hover:bg-lime-700 transition-colors flex items-center justify-center gap-2"
                                    (click)="downloadDocument(document2Details()?.id || '', document2Details()?.filename || '')">
                                    <i class="pi pi-download"></i>
                                    <span>Download Document</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- AI Summary Section -->
                <div class="border-1 border-neutral-150 rounded-lg p-6 bg-gradient-to-r from-lime-50 to-white shadow-sm">
                    <div class="flex items-start gap-4">
                        <div class="flex-shrink-0 w-12 h-12 bg-lime-500 rounded-full flex items-center justify-center">
                            <i class="pi pi-sparkles text-white text-xl"></i>
                        </div>
                        <div class="flex-1">
                            <h3 class="text-lg font-semibold text-gray-900 mb-2">
                                AI-Powered Analysis
                            </h3>
                            <p class="text-gray-700 leading-relaxed">{{ comparisonResult()!.aiSummary }}</p>

                            <div *ngIf="comparisonResult()!.keyDifferences.length > 0" class="mt-4">
                                <h4 class="text-sm font-semibold text-gray-800 mb-2">🔍 Key Observations:</h4>
                                <ul class="space-y-1">
                                    <li *ngFor="let diff of comparisonResult()!.keyDifferences" class="text-sm text-gray-700 flex items-start gap-2">
                                        <span class="text-blue-500 flex-shrink-0 mt-1">•</span>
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
            </div>
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class DispositionDocumentComparisonComponent implements OnInit {
    private http = inject(HttpClient);
    private messageService = inject(MessageService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);

    comparisonResult = signal<ComparisonResult | null>(null);
    loading = signal(true);
    shipmentId = '';

    // Computed signals for document fields and details
    document1Fields = signal<ParsedField[]>([]);
    document2Fields = signal<ParsedField[]>([]);
    document1Details = signal<any>(null);
    document2Details = signal<any>(null);

    ngOnInit(): void {
        this.route.queryParams.subscribe((params) => {
            this.shipmentId = params['shipmentId'] || '';
            const doc1 = params['doc1'];
            const doc2 = params['doc2'];

            if (!this.shipmentId || !doc1 || !doc2) {
                this.messageService.add({
                    severity: 'warn',
                    summary: 'Warning',
                    detail: 'Invalid comparison parameters',
                });
                this.loading.set(false);
                return;
            }

            this.loadComparison(doc1, doc2);
        });
    }

    private loadComparison(doc1Id: string, doc2Id: string): void {
        this.loading.set(true);

        // Load both the comparison result and the full document details with fields
        this.http
            .post<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/compare-documents`, {
                documentIds: [doc1Id, doc2Id],
            })
            .subscribe({
                next: (res) => {
                    const result = (res as any).data?.data || res.data;
                    this.comparisonResult.set(result);

                    // Load full document details with parsed fields
                    this.loadDocumentFields(doc1Id, doc2Id);
                },
                error: (err) => {
                    console.error('Failed to compare documents:', err);
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: err.error?.message || 'Failed to compare documents',
                    });
                    this.loading.set(false);
                },
            });
    }

    private loadDocumentFields(doc1Id: string, doc2Id: string): void {
        console.log('[Document Fields] Looking for doc1Id:', doc1Id);
        console.log('[Document Fields] Looking for doc2Id:', doc2Id);

        // Load fields for both documents from the shipment details
        this.http
            .get<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}`)
            .subscribe({
                next: (res) => {
                    console.log('[Document Fields] Raw response:', res);
                    const shipment = (res as any).data?.data || res.data;
                    console.log('[Document Fields] Shipment:', shipment);
                    const documents = shipment.documents || [];
                    console.log('[Document Fields] Documents:', documents);
                    console.log('[Document Fields] Document IDs in response:', documents.map((d: any) => ({ id: d.id, filename: d.filename, fieldCount: d.parsedFields?.length || 0 })));

                    const doc1 = documents.find((d: any) => d.id === doc1Id);
                    const doc2 = documents.find((d: any) => d.id === doc2Id);

                    console.log('[Document Fields] Searching for doc1Id:', doc1Id);
                    console.log('[Document Fields] Found Doc1:', doc1);
                    console.log('[Document Fields] Doc1 parsed fields:', doc1?.parsedFields);
                    console.log('[Document Fields] Searching for doc2Id:', doc2Id);
                    console.log('[Document Fields] Found Doc2:', doc2);
                    console.log('[Document Fields] Doc2 parsed fields:', doc2?.parsedFields);

                    // Set document details
                    this.document1Details.set(doc1 || null);
                    this.document2Details.set(doc2 || null);

                    // Set parsed fields
                    this.document1Fields.set(doc1?.parsedFields || []);
                    this.document2Fields.set(doc2?.parsedFields || []);
                    this.loading.set(false);
                },
                error: (err) => {
                    console.error('Failed to load document fields:', err);
                    this.loading.set(false);
                },
            });
    }

    downloadDocument(docId: string, filename: string): void {
        this.http
            .get<{ data: { data: { url: string } } }>(
                `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/documents/${docId}/download-url`
            )
            .subscribe({
                next: (response) => {
                    const url = response.data.data.url;
                    window.open(url, '_blank');
                },
                error: (err) => {
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to download document',
                    });
                },
            });
    }

    goBack(): void {
        this.router.navigate(['/release', this.shipmentId]);
    }

    formatFieldKey(fieldKey: string): string {
        if (!fieldKey) return '';

        // Split by dots to handle nested keys like "METADATA.ANALYSIS_DATE" or "CRITICAL BUSINESS FIELDS.CUSTOMER NAME"
        const parts = fieldKey.split('.');

        // Get only the last part (the actual field name)
        const lastPart = parts[parts.length - 1];

        // Format: handle both snake_case and camelCase
        // First split by underscores
        const underscoreParts = lastPart.split('_');

        // Then handle camelCase within each part
        const formattedWords = underscoreParts.flatMap(word => {
            // Split camelCase: "supplierBatchNumber" -> ["supplier", "Batch", "Number"]
            return word.replace(/([a-z])([A-Z])/g, '$1 $2').split(' ');
        });

        // Capitalize first letter of each word
        return formattedWords
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ');
    }

    getFieldValue(field: ParsedField): string {
        if (field.valueText !== null) return field.valueText;
        if (field.valueNumber !== null) return field.valueNumber.toString();
        if (field.valueBoolean !== null) return field.valueBoolean ? 'Yes' : 'No';
        if (field.valueDate !== null) return new Date(field.valueDate).toLocaleDateString();
        return 'N/A';
    }
}

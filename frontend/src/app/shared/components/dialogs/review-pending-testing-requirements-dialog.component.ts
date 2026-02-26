import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogRef, DIALOG_DATA } from '@angular/cdk/dialog';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import {
    ProductTestingRequirementsService,
    ProductTestingRequirementsResponseDto,
} from '@/app/core/services/product-testing-requirements.service';
import { ProductService } from '@/app/core/services/product.service';
import {
    ProductVersionUpgradeDialogComponent,
    ProductVersionUpgradeDialogData,
    ProductVersionUpgradeDialogResult,
} from '@/app/features/mpd/components/product-version-upgrade-dialog.component';

interface ReviewDialogData {
    productId: string;
}

interface FPSDocumentMetadata {
    id: string;
    filename: string;
    documentTitle?: string | null;
    documentVersion?: string | null;
    documentNumber?: string | null;
    uploadedAt?: string;
    parseStatus?: string;
    mlJobStatus?: string;
}

interface EditableRequirement {
    id?: string;
    localId: string;
    testMethod: string;
    testDescription: string;
    testSpecifications: string;
    testRevision: string;
    isIdentity: boolean;
    isConfirmatory: boolean;
    isRelease: boolean;
    isFull: boolean;
    matchedCompleteRequirementId?: string;
    matchedCompleteData?: {
        testSpecifications?: string;
        testRevision?: string;
        isIdentity?: boolean;
        isConfirmatory?: boolean;
        isRelease?: boolean;
        isFull?: boolean;
    };
    isPendingFromDocument?: boolean; // True if this is a pending requirement from the document
    original?: ProductTestingRequirementsResponseDto;
}

@Component({
    selector: 'qc-review-pending-testing-requirements-dialog',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, ToastModule, InputTextModule, TextareaModule, TooltipModule, CheckboxModule],
    providers: [MessageService, DialogService],
    template: `
        <div class="bg-white rounded-lg shadow-lg" style="min-width: 900px; max-width: 1100px;">
            <div class="flex justify-between items-center p-6 border-b border-gray-200">
                <div>
                    <h2 class="text-xl font-semibold">Review Pending Test Specifications</h2>
                    <p class="text-sm text-gray-500 mt-1" *ngIf="!loading()">
                        {{ requirements().length }} specifications{{ requirements().length !== 1 ? 's' : '' }} pending review
                    </p>
                </div>
                <button type="button" class="p-2 hover:bg-gray-100 rounded-lg" (click)="onCancel()">
                    <i class="pi pi-times text-gray-400"></i>
                </button>
            </div>

            <div class="p-6">
                <!-- Loading -->
                <div *ngIf="loading()" class="flex justify-center py-12">
                    <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
                </div>

                <!-- Edit requirements -->
                <div *ngIf="!loading()">
                    <!-- FPS Document Metadata Section (at top) -->
                    <div *ngIf="fpsDocument()" class="mb-4 border border-purple-200 rounded-lg p-4 bg-gradient-to-r from-purple-50 to-pink-50">
                        <div class="flex items-start gap-2 mb-3">
                            <span class="material-symbols-outlined text-purple-600 text-xl">description</span>
                            <div class="flex-1">
                                <div class="flex items-center gap-2 mb-1">
                                    <h3 class="text-sm font-semibold text-gray-900">FPS Document Information</h3>
                                    <span class="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded font-semibold">FPS</span>
                                </div>
                                <p class="text-xs text-gray-600">{{ fpsDocument()?.filename }}</p>
                            </div>
                        </div>

                        <div class="grid grid-cols-3 gap-3">
                            <div>
                                <label class="block text-xs font-medium text-gray-700 mb-1">
                                    Document Title <span class="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    pInputText
                                    [(ngModel)]="documentTitle"
                                    class="w-full text-sm"
                                    [class.border-red-500]="showDocumentMetadataError() && !documentTitle?.trim()"
                                    placeholder="Enter document title..."
                                />
                                <p *ngIf="!fpsDocument()?.documentTitle" class="text-xs text-amber-600 mt-1 flex items-center gap-1">
                                    <span class="material-symbols-outlined text-xs">warning</span>
                                    Not extracted - please enter manually
                                </p>
                            </div>

                            <div>
                                <label class="block text-xs font-medium text-gray-700 mb-1">
                                    Document Version <span class="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    pInputText
                                    [(ngModel)]="documentVersion"
                                    class="w-full text-sm"
                                    [class.border-red-500]="showDocumentMetadataError() && !documentVersion?.trim()"
                                    placeholder="e.g., Rev 1.0"
                                />
                                <p *ngIf="!fpsDocument()?.documentVersion" class="text-xs text-amber-600 mt-1 flex items-center gap-1">
                                    <span class="material-symbols-outlined text-xs">warning</span>
                                    Not extracted
                                </p>
                            </div>

                            <div>
                                <label class="block text-xs font-medium text-gray-700 mb-1">
                                    Document Number <span class="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    pInputText
                                    [(ngModel)]="documentNumber"
                                    class="w-full text-sm"
                                    [class.border-red-500]="showDocumentMetadataError() && !documentNumber?.trim()"
                                    placeholder="e.g., FPS-12345"
                                />
                                <p *ngIf="!fpsDocument()?.documentNumber" class="text-xs text-amber-600 mt-1 flex items-center gap-1">
                                    <span class="material-symbols-outlined text-xs">warning</span>
                                    Not extracted
                                </p>
                            </div>
                        </div>

                        <div *ngIf="showDocumentMetadataError() && (!documentTitle?.trim() || !documentVersion?.trim() || !documentNumber?.trim())" class="mt-3 text-red-500 text-sm flex items-center gap-1">
                            <span class="material-symbols-outlined text-sm">error</span>
                            <span>All document metadata fields are required</span>
                        </div>
                    </div>

                    <!-- Info banner for highlighting explanation -->
                    <div
                        *ngIf="hasMatchedRequirements() || hasNewRequirements() || hasUnmatchedRequirements()"
                        class="mb-4 bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-start gap-2"
                    >
                        <span class="material-symbols-outlined text-blue-600 text-lg mt-0.5">info</span>
                        <div class="text-sm text-blue-900 space-y-2">
                            <p class="font-medium">Row Color Legend:</p>

                            <div *ngIf="hasMatchedRequirements()" class="flex items-start gap-2">
                                <span class="w-4 h-4 bg-yellow-400 rounded mt-0.5 flex-shrink-0"></span>
                                <div>
                                    <span class="font-medium text-yellow-900">Yellow:</span>
                                    <span class="text-yellow-800"> Will replace existing requirements. Hover over "Specification" to see OLD vs NEW values.</span>
                                </div>
                            </div>

                            <div *ngIf="hasNewRequirements()" class="flex items-start gap-2">
                                <span class="w-4 h-4 bg-green-400 rounded mt-0.5 flex-shrink-0"></span>
                                <div>
                                    <span class="font-medium text-green-900">Green:</span>
                                    <span class="text-green-800"> New requirements extracted from document. Will be added to the product.</span>
                                </div>
                            </div>

                            <div *ngIf="hasUnmatchedRequirements()" class="flex items-start gap-2">
                                <span class="w-4 h-4 bg-blue-400 rounded mt-0.5 flex-shrink-0"></span>
                                <div>
                                    <span class="font-medium text-blue-900">Blue:</span>
                                    <span class="text-blue-800"> Existing in database but not found in new document. Review and decide to keep or remove.</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="flex justify-between items-center mb-3">
                        <div class="text-sm text-gray-600">
                            Edit existing rows, add new ones, or delete any row.
                        </div>
                        <p-button
                            label="Add Row"
                            icon="pi pi-plus"
                            severity="secondary"
                            (onClick)="addRow()"
                        />
                    </div>

                    <div *ngIf="requirements().length === 0" class="text-center py-10 text-gray-500 border border-dashed border-gray-200 rounded-lg">
                        <i class="pi pi-info-circle text-3xl text-gray-400 mb-3 block"></i>
                        <p class="text-base font-medium">No rows</p>
                        <p class="text-sm mt-1">Click “Add Row” to add a testing requirement.</p>
                    </div>

                    <div *ngIf="requirements().length > 0" class="space-y-4">
                        <div class="overflow-x-auto" style="max-height: 450px; overflow-y: auto;">
                            <table class="min-w-[1400px] divide-y divide-gray-200 table-fixed">
                                <thead class="bg-gray-50 sticky top-0 z-10">
                                    <tr>
                                        <th class="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style="width: 60px;">
                                            #
                                        </th>
                                        <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style="width: 200px;">
                                            Test Method
                                        </th>
                                        <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style="width: 350px;">
                                            Parameter (Description)
                                        </th>
                                        <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style="width: 400px;">
                                            Specification
                                        </th>
                                        <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style="width: 140px;">
                                            Revision
                                        </th>
                                        <th class="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider" style="width: 100px;">
                                            <div class="flex flex-col items-center gap-2">
                                                <span>Release</span>
                                                <div class="flex items-center gap-2 normal-case">
                                                    <p-checkbox
                                                        [binary]="true"
                                                        [ngModel]="isAllChecked('isRelease')"
                                                        [indeterminate]="isSomeChecked('isRelease')"
                                                        (ngModelChange)="setAll('isRelease', $event)"
                                                        pTooltip="Check/uncheck Release for all rows"
                                                        tooltipPosition="top"
                                                    />

                                                </div>
                                            </div>
                                        </th>
                                        <th class="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider" style="width: 90px;">
                                            <div class="flex flex-col items-center gap-2">
                                                <span>Full</span>
                                                <div class="flex items-center gap-2 normal-case">
                                                    <p-checkbox
                                                        [binary]="true"
                                                        [ngModel]="isAllChecked('isFull')"
                                                        [indeterminate]="isSomeChecked('isFull')"
                                                        (ngModelChange)="setAll('isFull', $event)"
                                                        pTooltip="Check/uncheck Full for all rows"
                                                        tooltipPosition="top"
                                                    />

                                                </div>
                                            </div>
                                        </th>
                                        <th class="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider" style="width: 120px;">
                                            <div class="flex flex-col items-center gap-2">
                                                <span>Confirmatory</span>
                                                <div class="flex items-center gap-2 normal-case">
                                                    <p-checkbox
                                                        [binary]="true"
                                                        [ngModel]="isAllChecked('isConfirmatory')"
                                                        [indeterminate]="isSomeChecked('isConfirmatory')"
                                                        (ngModelChange)="setAll('isConfirmatory', $event)"
                                                        pTooltip="Check/uncheck Confirmatory for all rows"
                                                        tooltipPosition="top"
                                                    />

                                                </div>
                                            </div>
                                        </th>
                                        <th class="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider" style="width: 100px;">
                                            <div class="flex flex-col items-center gap-2">
                                                <span>Identity</span>
                                                <div class="flex items-center gap-2 normal-case">
                                                    <p-checkbox
                                                        [binary]="true"
                                                        [ngModel]="isAllChecked('isIdentity')"
                                                        [indeterminate]="isSomeChecked('isIdentity')"
                                                        (ngModelChange)="setAll('isIdentity', $event)"
                                                        pTooltip="Check/uncheck Identity for all rows"
                                                        tooltipPosition="top"
                                                    />

                                                </div>
                                            </div>
                                        </th>
                                        <th class="px-4 py-3"></th>
                                    </tr>
                                </thead>
                                <tbody class="bg-white divide-y divide-gray-200">
                                    <tr
                                        *ngFor="let req of requirements(); let i = index; trackBy: trackByLocalId"
                                        class="hover:bg-gray-50"
                                        [ngClass]="{
                                            'bg-yellow-50 border-l-4 border-yellow-400': req.matchedCompleteRequirementId,
                                            'bg-green-50 border-l-4 border-green-400': isNewRow(req),
                                            'bg-blue-50 border-l-4 border-blue-400': isUnmatchedExistingRow(req)
                                        }"
                                    >
                                        <td class="px-3 py-3 text-sm text-gray-500 whitespace-nowrap">
                                            <div class="flex items-center gap-2">
                                                {{ i + 1 }}
                                                <span
                                                    *ngIf="req.matchedCompleteRequirementId"
                                                    class="material-symbols-outlined text-yellow-600 text-base"
                                                    pTooltip="Will replace existing requirement"
                                                    tooltipPosition="right"
                                                >
                                                    sync_alt
                                                </span>
                                                <span
                                                    *ngIf="isNewRow(req)"
                                                    class="material-symbols-outlined text-green-600 text-base"
                                                    pTooltip="New requirement - will be added"
                                                    tooltipPosition="right"
                                                >
                                                    add_circle
                                                </span>
                                                <span
                                                    *ngIf="isUnmatchedExistingRow(req)"
                                                    class="material-symbols-outlined text-blue-600 text-base"
                                                    pTooltip="In database but not in new document"
                                                    tooltipPosition="right"
                                                >
                                                    info
                                                </span>
                                            </div>
                                        </td>
                                        <td class="px-4 py-3">
                                            <input
                                                type="text"
                                                pInputText
                                                [(ngModel)]="req.testMethod"
                                                class="w-full text-sm"
                                                [pTooltip]="req.testMethod"
                                                tooltipPosition="top"
                                                style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"
                                                placeholder="Test method..."
                                            />
                                        </td>
                                        <td class="px-4 py-3">
                                            <input
                                                type="text"
                                                pInputText
                                                [(ngModel)]="req.testDescription"
                                                class="w-full text-sm"
                                                [pTooltip]="req.testDescription"
                                                tooltipPosition="top"
                                                style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"
                                                placeholder="Description..."
                                            />
                                        </td>
                                        <td class="px-4 py-3">
                                            <div class="relative">
                                                <input
                                                    type="text"
                                                    pInputText
                                                    [(ngModel)]="req.testSpecifications"
                                                    class="w-full text-sm"
                                                    [pTooltip]="
                                                        req.matchedCompleteData
                                                            ? 'OLD: ' + (req.matchedCompleteData.testSpecifications || '(empty)') + '\nNEW: ' + req.testSpecifications
                                                            : req.testSpecifications
                                                    "
                                                    tooltipPosition="top"
                                                    style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"
                                                    placeholder="Specification..."
                                                />
                                                <span
                                                    *ngIf="req.matchedCompleteData && req.matchedCompleteData.testSpecifications !== req.testSpecifications"
                                                    class="absolute right-2 top-1/2 transform -translate-y-1/2 text-xs bg-yellow-200 text-yellow-800 px-1.5 py-0.5 rounded font-medium"
                                                >
                                                    CHANGED
                                                </span>
                                            </div>
                                        </td>
                                        <td class="px-4 py-3">
                                            <input
                                                type="text"
                                                pInputText
                                                [(ngModel)]="req.testRevision"
                                                class="w-full text-sm"
                                                [pTooltip]="req.testRevision"
                                                tooltipPosition="top"
                                                style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"
                                                placeholder="Rev..."
                                            />
                                        </td>
                                        <td class="px-3 py-3 text-center">
                                            <p-checkbox [(ngModel)]="req.isRelease" [binary]="true" />
                                        </td>
                                        <td class="px-3 py-3 text-center">
                                            <p-checkbox [(ngModel)]="req.isFull" [binary]="true" />
                                        </td>
                                        <td class="px-3 py-3 text-center">
                                            <p-checkbox [(ngModel)]="req.isConfirmatory" [binary]="true" />
                                        </td>
                                        <td class="px-3 py-3 text-center">
                                            <p-checkbox [(ngModel)]="req.isIdentity" [binary]="true" />
                                        </td>
                                        <td class="px-4 py-3 text-right">
                                            <button
                                                type="button"
                                                class="p-2 hover:bg-red-50 rounded-lg"
                                                (click)="deleteRow(req.localId)"
                                                pTooltip="Delete row"
                                                tooltipPosition="left"
                                            >
                                                <i class="pi pi-trash text-red-500"></i>
                                            </button>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <!-- Actions -->
                <div class="flex justify-between items-center gap-2 mt-6" *ngIf="!loading()">
                    <!-- Left side: Reject button -->
                    <p-button
                        label="Reject All"
                        icon="pi pi-times"
                        severity="danger"
                        [outlined]="true"
                        [disabled]="requirements().length === 0 || rejecting()"
                        [loading]="rejecting()"
                        (onClick)="confirmReject()"
                    />

                    <!-- Right side: existing buttons -->
                    <div class="flex gap-2 ml-auto">
                        <p-button label="Cancel" variant="outlined" severity="secondary" (onClick)="onCancel()" />

                        <p-button
                            label="Approve & Upgrade Version"
                            icon="pi pi-check"
                            severity="success"
                            [disabled]="requirements().length === 0 && deletes().length === 0 || saving()"
                            [loading]="saving()"
                            (onClick)="openVersionUpgradeDialog()"
                        />
                    </div>
                </div>

                <p-toast position="bottom-right" />
            </div>
        </div>
    `,
})
export class ReviewPendingTestingRequirementsDialogComponent implements OnInit {
    private dialogRef = inject(DialogRef);
    private data = inject<ReviewDialogData>(DIALOG_DATA);
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private productService = inject(ProductService);
    private messageService = inject(MessageService);
    private dialogService = inject(DialogService);

    loading = signal(true);
    saving = signal(false);
    rejecting = signal(false);
    requirements = signal<EditableRequirement[]>([]);
    deletes = signal<string[]>([]);

    productName = signal('');
    versionMajor = signal(1);
    versionMinor = signal(0);
    fpsDocument = signal<FPSDocumentMetadata | null>(null);

    // Editable document metadata (for manual entry if not extracted)
    documentTitle = '';
    documentVersion = '';
    documentNumber = '';
    showDocumentMetadataError = signal(false);

    private readonly flagKeys = ['isRelease', 'isFull', 'isConfirmatory', 'isIdentity'] as const;
    private isFlagKey(value: string): value is (typeof this.flagKeys)[number] {
        return (this.flagKeys as readonly string[]).includes(value);
    }

    isAllChecked(flag: string): boolean {
        if (!this.isFlagKey(flag)) {
            return false;
        }
        const rows = this.requirements();
        return rows.length > 0 && rows.every((r) => (r as any)[flag] === true);
    }

    isSomeChecked(flag: string): boolean {
        if (!this.isFlagKey(flag)) {
            return false;
        }
        const rows = this.requirements();
        const anyChecked = rows.some((r) => (r as any)[flag] === true);
        return anyChecked && !this.isAllChecked(flag);
    }

    setAll(flag: string, value: boolean): void {
        if (!this.isFlagKey(flag)) {
            return;
        }
        this.requirements.set(this.requirements().map((r) => ({ ...r, [flag]: value } as any)));
    }

    ngOnInit(): void {
        this.loadData();
    }

    private loadData(): void {
        this.loading.set(true);

        this.productService.getProduct(this.data.productId).subscribe({
            next: (p: any) => {
                this.productName.set(p?.productName || '');
                this.versionMajor.set(p?.versionMajor ?? 1);
                this.versionMinor.set(p?.versionMinor ?? 0);
            },
        });

        // Load latest FPS document metadata
        this.productService.getLatestFPSDocument(this.data.productId).subscribe({
            next: (doc: FPSDocumentMetadata | null) => {
                if (doc) {
                    this.fpsDocument.set(doc);
                    // Pre-populate editable fields with extracted values
                    this.documentTitle = doc.documentTitle || '';
                    this.documentVersion = doc.documentVersion || '';
                    this.documentNumber = doc.documentNumber || '';
                }
            },
            error: (err: any) => {
                console.error('Error loading FPS document:', err);
                // Continue even if FPS document is not found
            },
        });

        // Fetch both pending AND complete requirements to show matched data
        // IMPORTANT: Only fetch Complete status requirements (not deleted ones)
        this.testingRequirementsService.getByProductId(this.data.productId).subscribe({
            next: (allReqs) => {
                // Filter to only include Complete status requirements (excludes Pending and soft-deleted records)
                const completeReqs = allReqs.filter((r) => (r as any).status === 'Complete');
                const completeMap = new Map(completeReqs.map((r) => [r.id, r]));

                this.testingRequirementsService.getPendingByProductId(this.data.productId).subscribe({
                    next: (reqs) => {
                        // Track which Complete requirements have been matched by Pending requirements
                        const matchedCompleteIds = new Set<string>();

                        // Map pending requirements with their matched complete data
                        const pendingRequirements = reqs.map((r) => {
                            const matchedId = (r as any).matchedCompleteRequirementId;
                            const matchedData = matchedId ? completeMap.get(matchedId) : undefined;

                            // Track that this Complete requirement has been matched
                            if (matchedId) {
                                matchedCompleteIds.add(matchedId);
                            }

                            // If matched, use the Complete row's flags; otherwise use pending row's flags
                            const flags = matchedData
                                ? {
                                    isIdentity: (matchedData as any).isIdentity ?? false,
                                    isConfirmatory: (matchedData as any).isConfirmatory ?? false,
                                    isRelease: (matchedData as any).isRelease ?? false,
                                    isFull: (matchedData as any).isFull ?? false,
                                }
                                : {
                                    isIdentity: (r as any).isIdentity ?? false,
                                    isConfirmatory: (r as any).isConfirmatory ?? false,
                                    isRelease: (r as any).isRelease ?? false,
                                    isFull: (r as any).isFull ?? false,
                                };

                            return {
                                id: r.id,
                                localId: r.id,
                                testMethod: r.testMethod || '',
                                testDescription: r.testDescription || '',
                                testSpecifications: r.testSpecifications || '',
                                testRevision: (r as any).testRevision || '',
                                ...flags,
                                matchedCompleteRequirementId: matchedId,
                                matchedCompleteData: matchedData
                                    ? {
                                        testSpecifications: matchedData.testSpecifications,
                                        testRevision: (matchedData as any).testRevision,
                                        isIdentity: (matchedData as any).isIdentity,
                                        isConfirmatory: (matchedData as any).isConfirmatory,
                                        isRelease: (matchedData as any).isRelease,
                                        isFull: (matchedData as any).isFull,
                                    }
                                    : undefined,
                                isPendingFromDocument: true, // Mark as pending from document
                                original: r,
                            };
                        });

                        // Find unmatched Complete requirements (exist in DB but not in new document)
                        const unmatchedCompleteRequirements = completeReqs
                            .filter((cr) => !matchedCompleteIds.has(cr.id))
                            .map((cr) => ({
                                id: cr.id,
                                localId: cr.id,
                                testMethod: cr.testMethod || '',
                                testDescription: cr.testDescription || '',
                                testSpecifications: cr.testSpecifications || '',
                                testRevision: (cr as any).testRevision || '',
                                isIdentity: (cr as any).isIdentity ?? false,
                                isConfirmatory: (cr as any).isConfirmatory ?? false,
                                isRelease: (cr as any).isRelease ?? false,
                                isFull: (cr as any).isFull ?? false,
                                matchedCompleteRequirementId: undefined, // Not matched
                                matchedCompleteData: undefined,
                                original: cr,
                            }));

                        // Combine: pending requirements first, then unmatched complete requirements
                        this.requirements.set([...pendingRequirements, ...unmatchedCompleteRequirements]);
                        this.deletes.set([]);
                        this.loading.set(false);
                    },
                    error: (err: any) => {
                        console.error('Error loading pending requirements:', err);
                        this.loading.set(false);
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to load pending requirements',
                            life: 5000,
                        });
                    },
                });
            },
            error: (err: any) => {
                console.error('Error loading complete requirements:', err);
                this.loading.set(false);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load requirements',
                    life: 5000,
                });
            },
        });
    }

    hasMatchedRequirements(): boolean {
        return this.requirements().some((r) => r.matchedCompleteRequirementId);
    }

    hasNewRequirements(): boolean {
        return this.requirements().some((r) => r.localId.startsWith('new_'));
    }

    hasUnmatchedRequirements(): boolean {
        return this.requirements().some((r) => r.id && !r.matchedCompleteRequirementId && !r.localId.startsWith('new_'));
    }

    isNewRow(req: EditableRequirement): boolean {
        // A row is "new" if:
        // 1. It's a manually added row (localId starts with 'new_'), OR
        // 2. It's a pending requirement from the document that doesn't match any existing complete requirement
        return req.localId.startsWith('new_') || ((req.isPendingFromDocument ?? false) && !req.matchedCompleteRequirementId);
    }

    isUnmatchedExistingRow(req: EditableRequirement): boolean {
        // A row is "unmatched existing" if it's a complete requirement (not from pending document)
        // that doesn't have a matching pending requirement
        return !!req.id && !req.isPendingFromDocument && !req.matchedCompleteRequirementId && !req.localId.startsWith('new_');
    }

    openVersionUpgradeDialog(): void {
        // Validate FPS document metadata if FPS document exists
        if (this.fpsDocument()) {
            const hasTitle = this.documentTitle?.trim();
            const hasVersion = this.documentVersion?.trim();
            const hasNumber = this.documentNumber?.trim();

            if (!hasTitle || !hasVersion || !hasNumber) {
                this.showDocumentMetadataError.set(true);
                this.messageService.add({
                    severity: 'warn',
                    summary: 'Missing Document Metadata',
                    detail: 'Please provide all FPS document metadata fields (title, version, and number) before proceeding.',
                    life: 5000,
                });
                return;
            }
        }
        this.showDocumentMetadataError.set(false);

        // Basic validation: test method is required for any upsert row
        const invalidRow = this.requirements().find((r) => (r.testMethod ?? '').trim().length === 0);
        if (invalidRow) {
            this.messageService.add({
                severity: 'warn',
                summary: 'Validation error',
                detail: 'Test method is required for all rows.',
                life: 5000,
            });
            return;
        }

        const dialogRef = this.dialogService.open(ProductVersionUpgradeDialogComponent, {
            data: {
                productName: this.productName(),
                currentVersion: `${this.versionMajor()}.${this.versionMinor()}`,
                versionMajor: this.versionMajor(),
                versionMinor: this.versionMinor(),
            } as ProductVersionUpgradeDialogData,
            header: 'Confirm Version Upgrade',
            width: '700px',
            modal: true,
            dismissableMask: false,
        });

        dialogRef.onClose.subscribe((result: ProductVersionUpgradeDialogResult) => {
            if (result && !result.cancelled && result.upgradeMajor !== undefined && result.comment) {
                this.submitReview(result.upgradeMajor, result.comment);
            }
        });
    }

    addRow(): void {
        const row: EditableRequirement = {
            localId: `new_${Date.now()}_${Math.random().toString(16).slice(2)}`,
            testMethod: '',
            testDescription: '',
            testSpecifications: '',
            testRevision: '',
            isIdentity: false,
            isConfirmatory: false,
            isRelease: false,
            isFull: false,
        };
        this.requirements.set([...this.requirements(), row]);
    }

    deleteRow(localId: string): void {
        const rows = this.requirements();
        const row = rows.find((r) => r.localId === localId);
        if (!row) {
            return;
        }

        if (row.id) {
            const existing = this.deletes();
            if (!existing.includes(row.id)) {
                this.deletes.set([...existing, row.id]);
            }
        }

        this.requirements.set(rows.filter((r) => r.localId !== localId));
    }

    trackByLocalId = (_: number, item: EditableRequirement) => item.localId;

    submitReview(upgradeMajor: boolean, versionComment: string): void {
        this.saving.set(true);

        const upserts = this.requirements().map((r) => ({
            id: r.id,
            testMethod: r.testMethod,
            testDescription: r.testDescription,
            testSpecifications: r.testSpecifications,
            testRevision: r.testRevision,
            isIdentity: r.isIdentity,
            isConfirmatory: r.isConfirmatory,
            isRelease: r.isRelease,
            isFull: r.isFull,
        }));

        const reviewPayload: any = {
            upserts,
            deletes: this.deletes(),
            upgradeMajor: upgradeMajor,
            comment: versionComment.trim(),
        };

        // Include FPS document metadata if FPS document exists
        if (this.fpsDocument()) {
            reviewPayload.fpsDocumentMetadata = {
                documentTitle: this.documentTitle.trim(),
                documentVersion: this.documentVersion.trim(),
                documentNumber: this.documentNumber.trim(),
            };
        }

        this.testingRequirementsService
            .reviewPending(this.data.productId, reviewPayload)
            .subscribe({
                next: () => {
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: `Testing requirements saved and version upgraded.`,
                        life: 5000,
                    });
                    setTimeout(() => this.dialogRef.close(true), 500);
                },
                error: (err) => {
                    console.error('Error reviewing requirements:', err);
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: err?.error?.message || 'Failed to save changes. Please try again.',
                        life: 5000,
                    });
                    this.saving.set(false);
                },
            });
    }

    confirmReject(): void {
        const count = this.requirements().length;
        if (count === 0) {
            return;
        }

        const confirmed = confirm(
            `Are you sure you want to reject all ${count} pending specification${count !== 1 ? 's' : ''}?\n\nThis action cannot be undone.`
        );

        if (confirmed) {
            this.rejectAll();
        }
    }

    rejectAll(): void {
        this.rejecting.set(true);

        this.testingRequirementsService
            .rejectPending(this.data.productId, {
                comment: 'User rejected ML-extracted specifications from review dialog',
            })
            .subscribe({
                next: (result: { success: boolean; deletedCount: number }) => {
                    this.messageService.add({
                        severity: 'info',
                        summary: 'Rejected',
                        detail: `${result.deletedCount} pending specification${result.deletedCount !== 1 ? 's' : ''} rejected.`,
                        life: 5000,
                    });
                    setTimeout(() => this.dialogRef.close(false), 500);
                },
                error: (err: any) => {
                    console.error('Error rejecting requirements:', err);
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: err?.error?.message || 'Failed to reject specifications. Please try again.',
                        life: 5000,
                    });
                    this.rejecting.set(false);
                },
            });
    }

    onCancel(): void {
        this.dialogRef.close(false);
    }
}

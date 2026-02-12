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
import {
    ProductTestingRequirementsService,
    ProductTestingRequirementsResponseDto,
} from '@/app/core/services/product-testing-requirements.service';
import { ProductService } from '@/app/core/services/product.service';

interface ReviewDialogData {
    productId: string;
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
    original?: ProductTestingRequirementsResponseDto;
}

@Component({
    selector: 'qc-review-pending-testing-requirements-dialog',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, ToastModule, InputTextModule, TextareaModule, TooltipModule, CheckboxModule],
    providers: [MessageService],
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

                <!-- Step 1: Edit requirements -->
                <div *ngIf="!loading() && step() === 1">
                    <!-- Info banner for highlighting explanation -->
                    <div
                        *ngIf="hasMatchedRequirements()"
                        class="mb-4 bg-yellow-50 border border-yellow-200 rounded-lg p-3 flex items-start gap-2"
                    >
                        <span class="material-symbols-outlined text-yellow-600 text-lg mt-0.5">info</span>
                        <div class="text-sm text-yellow-900">
                            <p class="font-medium">Some rows will replace existing requirements</p>
                            <p class="text-yellow-800 mt-1">
                                <span class="inline-flex items-center gap-1">
                                    <span class="w-3 h-3 bg-yellow-400 rounded"></span>
                                    Yellow highlighted rows
                                </span>
                                match existing approved requirements. Approving them will replace the old values with new ones.
                                Hover over the "Specification" field to see OLD vs NEW values.
                            </p>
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
                                            'bg-yellow-50 border-l-4 border-yellow-400': req.matchedCompleteRequirementId
                                        }"
                                    >
                                        <td class="px-3 py-3 text-sm text-gray-500 whitespace-nowrap">
                                            <div class="flex items-center gap-2">
                                                {{ i + 1 }}
                                                <span
                                                    *ngIf="req.matchedCompleteRequirementId"
                                                    class="material-symbols-outlined text-yellow-600 text-base"
                                                    pTooltip="This will replace an existing test requirement"
                                                    tooltipPosition="right"
                                                >
                                                    sync_alt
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

                <!-- Step 2: Version upgrade -->
                <div *ngIf="step() === 2" class="space-y-6">
                    <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div class="flex items-start gap-2">
                            <span class="material-symbols-outlined text-blue-600 text-sm mt-0.5">info</span>
                            <div class="text-sm text-blue-900">
                                <p class="font-medium mb-1">Confirm version upgrade</p>
                                <p class="text-blue-800">
                                    Product: <span class="font-medium">{{ productName() || 'Loading...' }}</span>
                                    <span class="ml-2">
                                        Current Version:
                                        <span class="font-mono bg-blue-100 px-2 py-0.5 rounded">v{{ versionMajor() }}.{{ versionMinor() }}</span>
                                    </span>
                                </p>
                                <p class="text-blue-700 mt-1">
                                    Approving {{ requirements().length }} testing requirement{{ requirements().length !== 1 ? 's' : '' }}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-2">Comment <span class="text-red-500">*</span></label>
                        <textarea
                            [(ngModel)]="versionComment"
                            rows="3"
                            class="w-full border rounded-lg p-3 text-sm"
                            [class.border-red-500]="showCommentError()"
                            [class.border-gray-300]="!showCommentError()"
                            placeholder="Add a comment describing what changed in this version..."
                        ></textarea>
                        <div *ngIf="showCommentError()" class="text-red-500 text-sm mt-1 flex items-center gap-1">
                            <span class="material-symbols-outlined text-sm">error</span>
                            <span>Comment is required</span>
                        </div>
                    </div>

                    <div>
                        <p class="text-sm font-medium text-gray-700 mb-3">Select upgrade type:</p>
                        <div class="grid grid-cols-2 gap-4">
                            <button
                                type="button"
                                (click)="selectUpgrade(true)"
                                class="border-2 rounded-lg bg-white hover:border-lime-500 hover:bg-lime-50 transition-all"
                                [ngClass]="{
                                    'border-lime-500': upgradeMajor() === true,
                                    'border-gray-200': upgradeMajor() !== true
                                }"
                            >
                                <div class="p-6 text-center">
                                    <div class="text-lg font-semibold text-gray-900 mb-1">Major Update</div>
                                    <div class="text-sm text-gray-600">Increment major version and reset minor to 0</div>
                                </div>
                            </button>

                            <button
                                type="button"
                                (click)="selectUpgrade(false)"
                                class="border-2 rounded-lg bg-white hover:border-blue-500 hover:bg-blue-50 transition-all"
                                [ngClass]="{
                                    'border-blue-500': upgradeMajor() === false,
                                    'border-gray-200': upgradeMajor() !== false
                                }"
                            >
                                <div class="p-6 text-center">
                                    <div class="text-lg font-semibold text-gray-900 mb-1">Minor Update</div>
                                    <div class="text-sm text-gray-600">Increment minor version</div>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Actions -->
                <div class="flex justify-between items-center gap-2 mt-6" *ngIf="!loading()">
                    <!-- Left side: Reject button -->
                    <p-button
                        *ngIf="step() === 1"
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
                        <p-button
                            *ngIf="step() === 2"
                            label="Back"
                            variant="outlined"
                            severity="secondary"
                            [disabled]="saving()"
                            (onClick)="goBack()"
                        />
                        <p-button label="Cancel" variant="outlined" severity="secondary" (onClick)="onCancel()" />

                        <p-button
                            *ngIf="step() === 1"
                            label="Save Changes"
                            icon="pi pi-arrow-right"
                            severity="success"
                            [disabled]="requirements().length === 0 && deletes().length === 0"
                            (onClick)="goToVersionStep()"
                        />

                        <p-button
                            *ngIf="step() === 2"
                            label="Approve & Upgrade Version"
                            icon="pi pi-check"
                            severity="success"
                            [disabled]="upgradeMajor() === null || !versionComment?.trim() || saving()"
                            [loading]="saving()"
                            (onClick)="submitReview()"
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

    loading = signal(true);
    saving = signal(false);
    rejecting = signal(false);
    step = signal<1 | 2>(1);
    requirements = signal<EditableRequirement[]>([]);
    deletes = signal<string[]>([]);
    upgradeMajor = signal<boolean | null>(null);
    versionComment = '';
    showCommentError = signal(false);

    productName = signal('');
    versionMajor = signal(1);
    versionMinor = signal(0);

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

        // Fetch both pending AND complete requirements to show matched data
        this.testingRequirementsService.getByProductId(this.data.productId).subscribe({
            next: (completeReqs) => {
                const completeMap = new Map(completeReqs.map((r) => [r.id, r]));

                this.testingRequirementsService.getPendingByProductId(this.data.productId).subscribe({
                    next: (reqs) => {
                        this.requirements.set(
                            reqs.map((r) => {
                                const matchedId = (r as any).matchedCompleteRequirementId;
                                const matchedData = matchedId ? completeMap.get(matchedId) : undefined;

                                return {
                                    id: r.id,
                                    localId: r.id,
                                    testMethod: r.testMethod || '',
                                    testDescription: r.testDescription || '',
                                    testSpecifications: r.testSpecifications || '',
                                    testRevision: (r as any).testRevision || '',
                                    isIdentity: (r as any).isIdentity ?? false,
                                    isConfirmatory: (r as any).isConfirmatory ?? false,
                                    isRelease: (r as any).isRelease ?? false,
                                    isFull: (r as any).isFull ?? false,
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
                                    original: r,
                                };
                            }),
                        );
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

    goToVersionStep(): void {
        this.upgradeMajor.set(null);
        this.versionComment = '';
        this.showCommentError.set(false);
        this.step.set(2);
    }

    goBack(): void {
        this.step.set(1);
    }

    selectUpgrade(isMajor: boolean): void {
        this.upgradeMajor.set(isMajor);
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

    submitReview(): void {
        if (this.upgradeMajor() === null) {
            return;
        }
        if (!this.versionComment?.trim()) {
            this.showCommentError.set(true);
            return;
        }
        this.showCommentError.set(false);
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

        if (upserts.length === 0 && this.deletes().length === 0) {
            this.messageService.add({
                severity: 'warn',
                summary: 'Nothing to save',
                detail: 'Add, edit, or delete at least one row before submitting.',
                life: 4000,
            });
            this.saving.set(false);
            return;
        }

        // Basic validation: test method is required for any upsert row
        const invalidRow = upserts.find((r) => (r.testMethod ?? '').trim().length === 0);
        if (invalidRow) {
            this.messageService.add({
                severity: 'warn',
                summary: 'Validation error',
                detail: 'Test method is required for all rows.',
                life: 5000,
            });
            this.saving.set(false);
            return;
        }

        this.testingRequirementsService
            .reviewPending(this.data.productId, {
                upserts,
                deletes: this.deletes(),
                upgradeMajor: this.upgradeMajor()!,
                comment: this.versionComment.trim(),
            })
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

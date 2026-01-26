import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormArray, FormBuilder, FormGroup } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { HttpClient } from '@angular/common/http';
import { ButtonModule } from 'primeng/button';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { Textarea } from 'primeng/inputtextarea';
import { ShipmentService } from '@/app/core/services/shipment.service';
import { APP_CONFIG } from '@environments/environment';

interface SampleRequirementRowVm {
    productId: string;
    productCode: string;
    productName: string;
    sampleRequirementId: string;
    qtyForTesting: string;
    noteForTesting: string;
    qtyForIdTesting: string;
    qtyForQc: string;
    noteForQc: string;
    qtyForRetains: string;
    noteForRetains: string;
    qtyForOtherSamples: string;
    noteForOtherSamples: string;
}

interface ClientUserOption {
    userId: string;
    userEmail: string;
    userRole: string;
}

@Component({
    selector: 'qc-generate-sample-request-dialog',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, ButtonModule, InputTextModule, Textarea, DropdownModule],
    template: `
        <div class="space-y-4" style="min-width: 980px; max-width: 1200px;">
            <div *ngIf="loading" class="text-center py-8">
                <i class="pi pi-spin pi-spinner text-3xl text-blue-500"></i>
                <p class="mt-2 text-gray-600">Loading sample request data...</p>
            </div>

            <div *ngIf="!loading && error" class="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p class="text-sm text-red-600">{{ error }}</p>
            </div>

            <ng-container *ngIf="pdfPreviewUrl; else editState">
                <div class="border border-gray-200 rounded-lg overflow-hidden">
                    <div style="height: 80vh;">
                        <iframe [src]="pdfPreviewUrl" style="width: 100%; height: 100%; border: 0;"></iframe>
                    </div>
                </div>

                <div class="flex justify-end gap-2 mt-2">
                    <p-button label="Close" severity="secondary" [outlined]="true" (onClick)="onCancel()" />
                    <p-button
                        label="Download"
                        icon="pi pi-download"
                        severity="success"
                        (onClick)="downloadPdf()"
                        [disabled]="!pdfBlob"
                    />
                </div>
            </ng-container>

            <ng-template #editState>
                <form *ngIf="!loading && !error && form" [formGroup]="form" class="space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Receiving Report # / PO #</label>
                            <input
                                pInputText
                                class="w-full"
                                formControlName="documentNumber"
                                [readonly]="lockedFields.documentNumber"
                                [disabled]="lockedFields.documentNumber"
                                [ngClass]="lockedFields.documentNumber ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                            />
                        </div>

                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Date Received</label>
                            <input pInputText class="w-full" formControlName="generatedDate" />
                        </div>

                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Lot #</label>
                            <input
                                pInputText
                                class="w-full"
                                formControlName="lotNumber"
                                [readonly]="lockedFields.lotNumber"
                                [disabled]="lockedFields.lotNumber"
                                [ngClass]="lockedFields.lotNumber ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                            />
                        </div>
                    </div>

                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Approved by</label>
                        <p-dropdown
                            class="w-full"
                            [options]="clientUserOptions"
                            formControlName="approvedByUserId"
                            placeholder="Select user"
                            [showClear]="true"
                            [disabled]="loadingClientUsers"
                        />
                    </div>

                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Product</label>
                        <p-dropdown
                            class="w-full"
                            [options]="productOptions"
                            formControlName="selectedProductId"
                            placeholder="Select a product"
                        />
                    </div>

                    <div class="border border-gray-200 rounded-lg overflow-hidden">
                        <div class="bg-gray-50 border-b border-gray-200 p-3 font-semibold text-sm">Products & Sample Requirements</div>
                        <div class="max-h-[50vh] overflow-y-auto">
                            <div formArrayName="rows" class="divide-y divide-gray-200">
                                <ng-container *ngFor="let rowCtrl of rows.controls; let i = index">
                                    <div
                                        *ngIf="rowCtrl.get('productId')?.value === selectedProductId"
                                        [formGroupName]="i"
                                        class="p-4"
                                    >
                                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                            <div>
                                                <label class="block text-xs font-medium text-gray-600 mb-1">Product Code</label>
                                                <input
                                                    pInputText
                                                    class="w-full"
                                                    formControlName="productCode"
                                                    [readonly]="!!lockedRowFields.productCode[i]"
                                                    [disabled]="!!lockedRowFields.productCode[i]"
                                                    [ngClass]="!!lockedRowFields.productCode[i] ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                                />
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-xs font-medium text-gray-600 mb-1">Product Name</label>
                                                <input
                                                    pInputText
                                                    class="w-full"
                                                    formControlName="productName"
                                                    [readonly]="!!lockedRowFields.productName[i]"
                                                    [disabled]="!!lockedRowFields.productName[i]"
                                                    [ngClass]="!!lockedRowFields.productName[i] ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                                />
                                            </div>
                                        </div>

                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for Testing (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForTesting" />
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">Note for Testing</label>
                                                <textarea pInputTextarea rows="2" class="w-full" formControlName="noteForTesting"></textarea>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for ID Testing (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForIdTesting" />
                                            </div>
                                            <div></div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for Q&C (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForQc" />
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">Note for Q&C</label>
                                                <textarea pInputTextarea rows="2" class="w-full" formControlName="noteForQc"></textarea>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for Retains (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForRetains" />
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">Note for Retains</label>
                                                <textarea pInputTextarea rows="2" class="w-full" formControlName="noteForRetains"></textarea>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for Other Samples (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForOtherSamples" />
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">Note for Other Samples</label>
                                                <textarea pInputTextarea rows="2" class="w-full" formControlName="noteForOtherSamples"></textarea>
                                            </div>
                                        </div>
                                    </div>
                                </ng-container>
                            </div>
                        </div>
                        <div class="border-t border-gray-200 p-4">
                            <label class="block text-sm font-medium text-gray-700 mb-1">Q&C Address</label>
                            <textarea pInputTextarea rows="3" class="w-full" formControlName="qcAddress"></textarea>
                        </div>
                    </div>
                </form>

                <div class="flex justify-end gap-2 mt-2">
                    <p-button label="Close" severity="secondary" [outlined]="true" (onClick)="onCancel()" />
                    <p-button
                        label="Generate PDF"
                        icon="pi pi-file-pdf"
                        severity="primary"
                        (onClick)="generatePDF()"
                        [loading]="generating"
                        [disabled]="loading || generating || !form"
                    />
                </div>
            </ng-template>
        </div>
    `,
})
export class GenerateSampleRequestDialogComponent implements OnInit, OnDestroy {
    private readonly http = inject(HttpClient);
    private readonly shipmentService = inject(ShipmentService);
    private readonly fb = inject(FormBuilder);
    private readonly config = inject(DynamicDialogConfig);
    private readonly ref = inject(DynamicDialogRef);
    private readonly sanitizer = inject(DomSanitizer);

    shipmentId = '';
    loading = false;
    generating = false;
    error: string | null = null;

    form!: FormGroup;

    pdfBlob: Blob | null = null;
    pdfPreviewUrl: SafeResourceUrl | null = null;
    private previewObjectUrl: string | null = null;

    productOptions: Array<{ label: string; value: string }> = [];
    clientUsers: ClientUserOption[] = [];
    clientUserOptions: Array<{ label: string; value: string }> = [];
    loadingClientUsers = false;

    lockedFields: { documentNumber: boolean; lotNumber: boolean } = {
        documentNumber: false,
        lotNumber: false,
    };

    lockedRowFields: { productCode: boolean[]; productName: boolean[] } = {
        productCode: [],
        productName: [],
    };

    get rows(): FormArray {
        return this.form.get('rows') as FormArray;
    }

    get selectedProductId(): string | null {
        return (this.form?.get('selectedProductId')?.value as string) || null;
    }

    ngOnInit(): void {
        this.shipmentId = this.config.data?.shipmentId;

        if (!this.shipmentId) {
            this.error = 'No shipment ID provided';
            return;
        }

        this.loadClientUsers();
        this.loadFormData();
    }

    ngOnDestroy(): void {
        this.cleanupPreviewUrl();
    }

    private isMeaningfulValue(value: any): boolean {
        if (value === null || value === undefined) return false;
        const normalized = String(value).trim().toUpperCase();
        return normalized.length > 0 && normalized !== 'N/A' && normalized !== 'NA';
    }

    private async loadFormData(): Promise<void> {
        this.loading = true;
        this.error = null;

        try {
            const response = await this.shipmentService.getSampleRequestFormData(this.shipmentId);
            const data = response?.data?.data;

            const products = data?.products || [];
            const flattenedRows: SampleRequirementRowVm[] = [];
            const rowProductCodeLocks: boolean[] = [];
            const rowProductNameLocks: boolean[] = [];
            const productsMap = new Map<string, { label: string; value: string }>();

            for (const item of products) {
                const product = item?.product;
                const sampleRequirements = item?.sampleRequirements || [];

                if (product?.id && !productsMap.has(product.id)) {
                    const productCode = product?.clientProductNumber || 'N/A';
                    const productName = product?.productName || 'N/A';
                    productsMap.set(product.id, {
                        value: product.id,
                        label: `${productName} - ${productCode}`,
                    });
                }

                for (const req of sampleRequirements) {
                    const row = {
                        productId: product?.id,
                        productCode: product?.clientProductNumber || 'N/A',
                        productName: product?.productName || 'N/A',
                        sampleRequirementId: req?.id,
                        qtyForTesting: req?.qtyForTesting || '',
                        noteForTesting: req?.noteForTesting || '',
                        qtyForIdTesting: req?.qtyForIdTesting || '',
                        qtyForQc: req?.qtyForQc || '',
                        noteForQc: req?.noteForQc || '',
                        qtyForRetains: req?.qtyForRetains || '',
                        noteForRetains: req?.noteForRetains || '',
                        qtyForOtherSamples: req?.qtyForOtherSamples || '',
                        noteForOtherSamples: req?.noteForOtherSamples || '',
                    };
                    flattenedRows.push(row);
                    rowProductCodeLocks.push(this.isMeaningfulValue(row.productCode));
                    rowProductNameLocks.push(this.isMeaningfulValue(row.productName));
                }
            }

            this.productOptions = Array.from(productsMap.values());
            const initialSelectedProductId = this.productOptions[0]?.value || '';

            this.form = this.fb.group({
                documentNumber: [data?.documentNumber || ''],
                generatedDate: [data?.generatedDate || ''],
                lotNumber: [data?.lotNumber || ''],
                qcAddress: ['2000 Argentia Road, Plaza 2, Suite 220\nMississauga, ON\nL5N 1V8'],
                approvedByUserId: [''],
                selectedProductId: [initialSelectedProductId],
                rows: this.fb.array(
                    flattenedRows.map((row) =>
                        this.fb.group({
                            productId: [row.productId],
                            productCode: [row.productCode],
                            productName: [row.productName],
                            sampleRequirementId: [row.sampleRequirementId],
                            qtyForTesting: [row.qtyForTesting],
                            noteForTesting: [row.noteForTesting],
                            qtyForIdTesting: [row.qtyForIdTesting],
                            qtyForQc: [row.qtyForQc],
                            noteForQc: [row.noteForQc],
                            qtyForRetains: [row.qtyForRetains],
                            noteForRetains: [row.noteForRetains],
                            qtyForOtherSamples: [row.qtyForOtherSamples],
                            noteForOtherSamples: [row.noteForOtherSamples],
                        }),
                    ),
                ),
            });

            this.lockedFields = {
                documentNumber: this.isMeaningfulValue(data?.documentNumber),
                lotNumber: this.isMeaningfulValue(data?.lotNumber),
            };
            this.lockedRowFields = {
                productCode: rowProductCodeLocks,
                productName: rowProductNameLocks,
            };

            if (this.lockedFields.documentNumber) {
                this.form.get('documentNumber')?.disable({ emitEvent: false });
            } else {
                this.form.get('documentNumber')?.enable({ emitEvent: false });
            }

            if (this.lockedFields.lotNumber) {
                this.form.get('lotNumber')?.disable({ emitEvent: false });
            } else {
                this.form.get('lotNumber')?.enable({ emitEvent: false });
            }

            this.rows.controls.forEach((rowCtrl, i) => {
                const productCodeLocked = !!this.lockedRowFields.productCode[i];
                const productNameLocked = !!this.lockedRowFields.productName[i];

                const productCodeCtrl = rowCtrl.get('productCode');
                const productNameCtrl = rowCtrl.get('productName');

                if (productCodeLocked) {
                    productCodeCtrl?.disable({ emitEvent: false });
                } else {
                    productCodeCtrl?.enable({ emitEvent: false });
                }

                if (productNameLocked) {
                    productNameCtrl?.disable({ emitEvent: false });
                } else {
                    productNameCtrl?.enable({ emitEvent: false });
                }
            });

            if (flattenedRows.length === 0) {
                this.error = 'No sample requirements found for the product(s) linked to this shipment.';
            }
        } catch (err: any) {
            console.error('Error loading sample request form data:', err);
            this.error = err?.message || err?.error?.message || 'Failed to load sample request form data';
        } finally {
            this.loading = false;
        }
    }

    async generatePDF(): Promise<void> {
        if (!this.form) {
            return;
        }

        this.generating = true;
        this.error = null;

        try {
            const raw = this.form.getRawValue();

            const payload = {
                lotNumber: raw.lotNumber,
                qcAddress: raw.qcAddress,
                approvedByUserId: raw.approvedByUserId || null,
                rows: (raw.rows || []).map((r: any) => ({
                    productId: r.productId,
                    sampleRequirementId: r.sampleRequirementId,
                    qtyForTesting: r.qtyForTesting,
                    qtyForIdTesting: r.qtyForIdTesting,
                    qtyForQc: r.qtyForQc,
                    qtyForRetains: r.qtyForRetains,
                    qtyForOtherSamples: r.qtyForOtherSamples,
                    noteForTesting: r.noteForTesting,
                    noteForQc: r.noteForQc,
                    noteForRetains: r.noteForRetains,
                    noteForOtherSamples: r.noteForOtherSamples,
                })),
            };

            const blob = await this.shipmentService.generateSampleRequestPdfWithEditedData(this.shipmentId, payload);
            this.pdfBlob = blob;
            this.setPreviewFromBlob(blob);
        } catch (err: any) {
            console.error('Error generating sample request PDF:', err);
            this.error = err?.message || 'Failed to generate PDF. Please try again.';
        } finally {
            this.generating = false;
        }
    }

    private loadClientUsers(): void {
        this.loadingClientUsers = true;
        this.http
            .get<any>(`${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/client-users`, {
                withCredentials: true,
            })
            .subscribe({
                next: (res) => {
                    const data = res?.data;
                    this.clientUsers = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
                    this.clientUserOptions = this.clientUsers.map((u) => ({
                        label: u.userEmail,
                        value: u.userId,
                    }));
                },
                error: (err) => {
                    console.error('Error loading client users:', err);
                },
                complete: () => {
                    this.loadingClientUsers = false;
                },
            });
    }

    downloadPdf(): void {
        if (!this.pdfBlob) {
            return;
        }
        const url = globalThis.URL.createObjectURL(this.pdfBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `sample-request-form-${this.shipmentId}-${new Date().toISOString().split('T')[0]}.pdf`;
        link.click();
        globalThis.URL.revokeObjectURL(url);

        setTimeout(() => {
            this.ref.close(true);
        }, 100);
    }

    private setPreviewFromBlob(blob: Blob): void {
        this.cleanupPreviewUrl();
        const url = globalThis.URL.createObjectURL(blob);
        this.previewObjectUrl = url;
        this.pdfPreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
    }

    private cleanupPreviewUrl(): void {
        if (this.previewObjectUrl) {
            globalThis.URL.revokeObjectURL(this.previewObjectUrl);
        }
        this.previewObjectUrl = null;
        this.pdfPreviewUrl = null;
    }

    onCancel(): void {
        this.ref.close(false);
    }
}

import { Component, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ReactiveFormsModule, FormArray, FormBuilder, FormGroup } from '@angular/forms';
import { PdfViewerModule } from 'ng2-pdf-viewer';
import { HttpClient } from '@angular/common/http';
import { ButtonModule } from 'primeng/button';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { Textarea } from 'primeng/inputtextarea';
import { ShipmentService } from '@/app/core/services/shipment.service';
import { APP_CONFIG } from '@environments/environment';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { AutoComplete } from 'primeng/autocomplete';

interface SampleRequirementRowVm {
    productId: string;
    productCode: string;
    productName: string;
    packageSize: string;
    sampleRequirementId: string;
    qtyForFullTesting: string;
    noteForTesting: string;
    qtyForIdTesting: string;
    noteForIdTesting: string;
    qtyForPackagingId: string;
    qtyForLabTesting: string;
    qtyForQc: string;
    noteForQc: string;
    qtyForRetainsFull: string;
    qtyForRetainsId: string;
    qtyForRetainsLab: string;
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
    imports: [CommonModule, FormsModule, ReactiveFormsModule, ButtonModule, InputTextModule, Textarea, DropdownModule, AutoCompleteModule, PdfViewerModule],
    template: `
        <div class="space-y-4" style="min-width: 800px; max-width: 1200px;">
            <div *ngIf="loading" class="text-center py-8">
                <i class="pi pi-spin pi-spinner text-3xl text-blue-500"></i>
                <p class="mt-2 text-gray-600">Loading sample request data...</p>
            </div>

            <div *ngIf="!loading && error" class="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p class="text-sm text-red-600">{{ error }}</p>
            </div>

            <div *ngIf="!loading && warning" class="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <p class="text-sm text-amber-700"><i class="pi pi-exclamation-triangle mr-1"></i>{{ warning }}</p>
            </div>

            <ng-container *ngIf="pdfPreviewUrl; else editState">
                <div class="border border-gray-200 rounded-lg overflow-hidden">
                    <div style="height: 80vh;">
                        <pdf-viewer
                            [src]="pdfPreviewUrl"
                            [render-text]="true"
                            [original-size]="false"
                            [autoresize]="true"
                            style="display: block; width: 100%; height: 100%;"
                        ></pdf-viewer>
                    </div>
                </div>

                <div class="mt-3">
                    <label class="block text-sm font-medium text-gray-700 mb-1">Recipients</label>
                    <p-autoComplete
                        #recipientsAuto
                        styleClass="w-full"
                        inputStyleClass="w-full"
                        [suggestions]="filteredRecipientEmails"
                        (completeMethod)="filterRecipientEmails($event)"
                        [(ngModel)]="selectedRecipientEmails"
                        (ngModelChange)="onRecipientsModelChange($event)"
                        (keydown)="onRecipientsKeyDown($event)"
                        (onBlur)="onRecipientsBlur()"
                        (onSelect)="onRecipientSelect()"
                        name="sampleRequestRecipients"
                        [multiple]="true"
                        [forceSelection]="false"
                        [dropdown]="true"
                        placeholder="Select one or more emails, or type to add"
                        [disabled]="loadingRecipients"
                        appendTo="body"
                    ></p-autoComplete>
                    <small class="text-red-500" *ngIf="recipientOptions.length === 0 && !loadingRecipients">
                        No suggested contacts with email found for this warehouse. You can still type one or more email addresses.
                    </small>
                    <small class="text-red-500" *ngIf="recipientError">{{ recipientError }}</small>
                </div>

                <div class="mt-3">
                    <label class="block text-sm font-medium text-gray-700 mb-1">Email message (optional)</label>
                    <textarea
                        pInputTextarea
                        class="w-full"
                        rows="3"
                        [(ngModel)]="emailMessage"
                        placeholder="Add an optional message to include in the email"
                    ></textarea>
                </div>

                <div *ngIf="error" class="p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p class="text-sm text-red-600">{{ error }}</p>
                </div>

                <div class="flex justify-end gap-2 mt-2">
                    <p-button label="Back" severity="secondary" [outlined]="true" icon="pi pi-arrow-left" (onClick)="goBackToEdit()" />
                    <p-button
                        label="Send Email"
                        icon="pi pi-envelope"
                        severity="primary"
                        (onClick)="onSendEmailClick()"
                        [loading]="sendingEmail"
                        [disabled]="!form || sendingEmail"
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
                        <div>
                            <div formArrayName="rows" class="divide-y divide-gray-200">
                                <ng-container *ngFor="let rowCtrl of rows.controls; let i = index">
                                    <div
                                        *ngIf="rowCtrl.get('productId')?.value === selectedProductId"
                                        [formGroupName]="i"
                                        class="p-4"
                                    >
                                        <div *ngIf="rowCtrl.get('packageSize')?.value" class="mb-3 px-3 py-2 bg-blue-50 border border-blue-200 rounded text-sm font-medium text-blue-800">
                                            Pkg. Size: {{ rowCtrl.get('packageSize')?.value }}
                                        </div>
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
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for Full Testing (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForFullTesting" />
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">Note for Testing</label>
                                                <textarea pInputTextarea rows="2" class="w-full" formControlName="noteForTesting"></textarea>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for ID Testing (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForIdTesting" />
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">Note for ID Testing</label>
                                                <textarea pInputTextarea rows="2" class="w-full" formControlName="noteForIdTesting"></textarea>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for Packaging ID (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForPackagingId" />
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for Lab Testing (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForLabTesting" />
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for Q&C (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForQc" />
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">Note for Q&C</label>
                                                <textarea pInputTextarea rows="2" class="w-full" formControlName="noteForQc"></textarea>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for Retains Full (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForRetainsFull" />
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">Note for Retains</label>
                                                <textarea pInputTextarea rows="2" class="w-full" formControlName="noteForRetains"></textarea>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for Retains ID (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForRetainsId" />
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">QTY for Retains Lab (units)</label>
                                                <input pInputText class="w-full" formControlName="qtyForRetainsLab" />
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
    private readonly clientRecordsService = inject(ClientRecordsService);
    private readonly fb = inject(FormBuilder);
    private readonly dialogRef = inject(DynamicDialogRef);
    private readonly config = inject(DynamicDialogConfig);

    shipmentId = '';
    clientRecordId: string | null = null;
    loading = false;
    generating = false;
    finalizingDownload = false;
    sendingEmail = false;
    loadingRecipients = false;
    error: string | null = null;
    warning: string | null = null;

    form!: FormGroup;

    pdfBlob: Blob | null = null;
    pdfPreviewUrl: string | null = null;
    private previewObjectUrl: string | null = null;

    emailMessage = '';
    emailComposerOpen = false;

    @ViewChild('recipientsAuto') recipientsAuto?: AutoComplete;

    recipientOptions: Array<{ label: string; value: string }> = [];
    recipientEmailOptions: string[] = [];
    filteredRecipientEmails: string[] = [];
    selectedRecipientEmails: string[] = [];
    recipientError: string | null = null;
    private recipientQuery: string = '';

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

    private buildPayloadFromForm(): any {
        const raw = this.form.getRawValue();
        return {
            lotNumber: raw.lotNumber,
            qcAddress: raw.qcAddress,
            approvedByUserId: raw.approvedByUserId || null,
            rows: (raw.rows || []).map((r: any) => ({
                productId: r.productId,
                sampleRequirementId: r.sampleRequirementId,
                qtyForFullTesting: r.qtyForFullTesting,
                qtyForIdTesting: r.qtyForIdTesting,
                qtyForPackagingId: r.qtyForPackagingId,
                qtyForLabTesting: r.qtyForLabTesting,
                qtyForQc: r.qtyForQc,
                qtyForRetainsFull: r.qtyForRetainsFull,
                qtyForRetainsId: r.qtyForRetainsId,
                qtyForRetainsLab: r.qtyForRetainsLab,
                qtyForOtherSamples: r.qtyForOtherSamples,
                noteForTesting: r.noteForTesting,
                noteForIdTesting: r.noteForIdTesting,
                noteForQc: r.noteForQc,
                noteForRetains: r.noteForRetains,
                noteForOtherSamples: r.noteForOtherSamples,
            })),
        };
    }

    async finalizeAndDownloadPdf(): Promise<void> {
        if (!this.form) {
            return;
        }

        this.finalizingDownload = true;
        this.error = null;

        try {
            const payload = this.buildPayloadFromForm();
            const blob = await this.shipmentService.finalizeSampleRequestPdfForDownload(this.shipmentId, payload);

            const url = globalThis.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `sample-request-form-${this.shipmentId}-${new Date().toISOString().split('T')[0]}.pdf`;
            link.click();
            globalThis.URL.revokeObjectURL(url);

            setTimeout(() => {
                this.dialogRef.close(true);
            }, 100);
        } catch (err: any) {
            console.error('Error finalizing sample request PDF for download:', err);
            this.error = await this.extractErrorMessage(err, 'Failed to finalize PDF for download. Please try again.');
        } finally {
            this.finalizingDownload = false;
        }
    }

    async onSendEmailClick(): Promise<void> {
        if (!this.form) {
            return;
        }

        this.commitRecipientEmailsFromInput();

        this.onRecipientsModelChange(this.selectedRecipientEmails);
        if (this.recipientError) {
            this.error = this.recipientError;
            return;
        }

        if (!this.selectedRecipientEmails || this.selectedRecipientEmails.length === 0) {
            this.error = 'Please select at least one recipient';
            return;
        }

        this.sendingEmail = true;
        this.error = null;

        try {
            const payload = this.buildPayloadFromForm();
            await this.shipmentService.finalizeSampleRequestPdfForEmail(this.shipmentId, {
                ...payload,
                receiverEmails: this.selectedRecipientEmails,
                messageBody: this.emailMessage,
            });
            setTimeout(() => {
                this.dialogRef.close(true);
            }, 100);
        } catch (err: any) {
            console.error('Error finalizing sample request PDF for email:', err);
            this.error = await this.extractErrorMessage(err, 'Failed to send PDF via email. Please try again.');
        } finally {
            this.sendingEmail = false;
        }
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

            this.clientRecordId = data?.clientRecordId || null;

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
                        packageSize: req?.packageSize || '',
                        sampleRequirementId: req?.id,
                        qtyForFullTesting: req?.qtyForFullTesting || '',
                        noteForTesting: req?.noteForTesting || '',
                        qtyForIdTesting: req?.qtyForIdTesting || '',
                        noteForIdTesting: req?.noteForIdTesting || '',
                        qtyForPackagingId: req?.qtyForPackagingId || '',
                        qtyForLabTesting: req?.qtyForLabTesting || '',
                        qtyForQc: req?.qtyForQc || '',
                        noteForQc: req?.noteForQc || '',
                        qtyForRetainsFull: req?.qtyForRetainsFull || '',
                        qtyForRetainsId: req?.qtyForRetainsId || '',
                        qtyForRetainsLab: req?.qtyForRetainsLab || '',
                        noteForRetains: req?.noteForRetains || '',
                        qtyForOtherSamples: req?.qtyForOtherSamples || '',
                        noteForOtherSamples: req?.noteForOtherSamples || '',
                    };
                    flattenedRows.push(row);
                    rowProductCodeLocks.push(this.isMeaningfulValue(row.productCode));
                    rowProductNameLocks.push(this.isMeaningfulValue(row.productName));
                }
            }

            // If no sample requirements found but products exist, create empty rows for manual entry
            if (flattenedRows.length === 0 && products.length > 0) {
                for (const item of products) {
                    const product = item?.product;
                    if (!product?.id) continue;
                    const row: SampleRequirementRowVm = {
                        productId: product.id,
                        productCode: product.clientProductNumber || '',
                        productName: product.productName || '',
                        packageSize: '',
                        sampleRequirementId: '',
                        qtyForFullTesting: '',
                        noteForTesting: '',
                        qtyForIdTesting: '',
                        noteForIdTesting: '',
                        qtyForPackagingId: '',
                        qtyForLabTesting: '',
                        qtyForQc: '',
                        noteForQc: '',
                        qtyForRetainsFull: '',
                        qtyForRetainsId: '',
                        qtyForRetainsLab: '',
                        noteForRetains: '',
                        qtyForOtherSamples: '',
                        noteForOtherSamples: '',
                    };
                    flattenedRows.push(row);
                    rowProductCodeLocks.push(this.isMeaningfulValue(row.productCode));
                    rowProductNameLocks.push(this.isMeaningfulValue(row.productName));
                }
                this.warning = 'No sample requirements found in the product master data. You can fill in the form manually below.';
            } else if (flattenedRows.length === 0) {
                this.error = 'No products linked to this shipment. Please link a product first.';
                return;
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
                            packageSize: [row.packageSize],
                            sampleRequirementId: [row.sampleRequirementId],
                            qtyForFullTesting: [row.qtyForFullTesting],
                            noteForTesting: [row.noteForTesting],
                            qtyForIdTesting: [row.qtyForIdTesting],
                            noteForIdTesting: [row.noteForIdTesting],
                            qtyForPackagingId: [row.qtyForPackagingId],
                            qtyForLabTesting: [row.qtyForLabTesting],
                            qtyForQc: [row.qtyForQc],
                            noteForQc: [row.noteForQc],
                            qtyForRetainsFull: [row.qtyForRetainsFull],
                            qtyForRetainsId: [row.qtyForRetainsId],
                            qtyForRetainsLab: [row.qtyForRetainsLab],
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

        } catch (err: any) {
            console.error('Error loading sample request form data:', err);
            this.error = await this.extractErrorMessage(err, 'Failed to load sample request form data. Please try again.');
        } finally {
            this.loading = false;
        }
    }

    private async loadRecipientsIfNeeded(): Promise<void> {
        if (this.loadingRecipients) {
            return;
        }
        if (!this.clientRecordId) {
            this.recipientOptions = [];
            return;
        }
        if (this.recipientOptions.length > 0) {
            return;
        }

        this.loadingRecipients = true;
        try {
            const warehouses = await new Promise<any[]>((resolve) => {
                this.clientRecordsService.getWarehouseDetails(this.clientRecordId as string).subscribe({
                    next: (res: any) => resolve(res || []),
                    error: () => resolve([]),
                });
            });

            const seen = new Set<string>();
            const options: Array<{ label: string; value: string }> = [];

            for (const w of warehouses || []) {
                const warehouseName = w?.warehouseName || 'Warehouse';
                const contacts = w?.contacts || [];
                for (const c of contacts) {
                    const email = (c?.email || '').trim();
                    if (!email) continue;
                    if (seen.has(email)) continue;
                    seen.add(email);

                    const role = c?.roleDescription ? ` - ${c.roleDescription}` : '';
                    const fullName = c?.fullName || email;
                    options.push({
                        label: `${fullName}${role}(${warehouseName})`,
                        value: email,
                    });
                }
            }

            this.recipientOptions = options;
            this.recipientEmailOptions = options.map((o) => o.value);
            this.filteredRecipientEmails = [...this.recipientEmailOptions];
        } finally {
            this.loadingRecipients = false;
        }
    }

    filterRecipientEmails(event: any): void {
        const rawQuery = String(event?.query || '');
        this.recipientQuery = rawQuery;
        const query = rawQuery.toLowerCase();
        const source = Array.isArray(this.recipientEmailOptions) ? this.recipientEmailOptions : [];

        this.filteredRecipientEmails = !query
            ? [...source]
            : source.filter((email) => email.toLowerCase().includes(query));
    }

    onRecipientsModelChange(value: any): void {
        if (!Array.isArray(value)) {
            return;
        }
        const normalized = this.normalizeRecipientEmails(value);
        const invalid = normalized.filter((e) => !this.isValidEmail(e));

        this.recipientError = invalid.length > 0 ? `Invalid email address: ${invalid.join(', ')}` : null;
        this.selectedRecipientEmails = normalized.filter((e) => this.isValidEmail(e));
    }

    onRecipientSelect(): void {
        this.commitRecipientEmailsFromText(this.recipientQuery);
        this.onRecipientsModelChange(this.selectedRecipientEmails);
    }

    onRecipientsBlur(): void {
        this.commitRecipientEmailsFromInput();
        this.onRecipientsModelChange(this.selectedRecipientEmails);
    }

    onRecipientsKeyDown(event: KeyboardEvent): void {
        const key = event.key;
        const isSeparator = key === 'Enter' || key === ',' || key === ' ' || key === 'Spacebar';
        if (!isSeparator && key !== 'Tab') {
            return;
        }

        this.commitRecipientEmailsFromInput();
        if (isSeparator) {
            event.preventDefault();
            event.stopPropagation();
        }
    }

    private commitRecipientEmailsFromInput(): void {
        const inputEl = this.recipientsAuto?.inputEL?.nativeElement as HTMLInputElement | undefined;
        const raw = (inputEl?.value || '').trim();
        if (!raw) {
            return;
        }

        const didCommitAll = this.commitRecipientEmailsFromText(raw);
        if (didCommitAll && inputEl) {
            inputEl.value = '';
        }
    }

    private commitRecipientEmailsFromText(rawText: string): boolean {
        const tokens = String(rawText || '')
            .split(/[\s,]+/g)
            .map((t) => t.trim())
            .filter(Boolean);

        if (tokens.length === 0) {
            return true;
        }

        const valid = tokens.filter((t) => this.isValidEmail(t));
        const invalid = tokens.filter((t) => !this.isValidEmail(t));

        if (valid.length > 0) {
            this.selectedRecipientEmails = [...new Set([...(this.selectedRecipientEmails || []), ...valid])];
        }

        this.recipientError = invalid.length > 0 ? `Invalid email address: ${invalid.join(', ')}` : null;
        return invalid.length === 0;
    }

    private normalizeRecipientEmails(value: any): string[] {
        const arr = Array.isArray(value) ? value : [];
        const parts = arr.flatMap((v) => String(v || '').split(/[\s,]+/g));
        const cleaned = parts
            .map((p) => p.trim())
            .filter(Boolean);

        return [...new Set(cleaned)];
    }

    private isValidEmail(email: string): boolean {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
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
                    qtyForFullTesting: r.qtyForFullTesting,
                    qtyForIdTesting: r.qtyForIdTesting,
                    qtyForPackagingId: r.qtyForPackagingId,
                    qtyForLabTesting: r.qtyForLabTesting,
                    qtyForQc: r.qtyForQc,
                    qtyForRetainsFull: r.qtyForRetainsFull,
                    qtyForRetainsId: r.qtyForRetainsId,
                    qtyForRetainsLab: r.qtyForRetainsLab,
                    qtyForOtherSamples: r.qtyForOtherSamples,
                    noteForTesting: r.noteForTesting,
                    noteForIdTesting: r.noteForIdTesting,
                    noteForQc: r.noteForQc,
                    noteForRetains: r.noteForRetains,
                    noteForOtherSamples: r.noteForOtherSamples,
                })),
            };

            const blob = await this.shipmentService.generateSampleRequestPdfWithEditedData(this.shipmentId, payload);
            this.pdfBlob = blob;
            this.setPreviewFromBlob(blob);

            await this.loadRecipientsIfNeeded();
        } catch (err: any) {
            console.error('Error generating sample request PDF:', err);
            this.error = await this.extractErrorMessage(err, 'Failed to generate PDF. Please try again.');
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

    private setPreviewFromBlob(blob: Blob): void {
        this.cleanupPreviewUrl();
        this.pdfBlob = blob;
        this.previewObjectUrl = globalThis.URL.createObjectURL(blob);
        this.pdfPreviewUrl = this.previewObjectUrl;
    }

    private cleanupPreviewUrl(): void {
        if (this.previewObjectUrl) {
            globalThis.URL.revokeObjectURL(this.previewObjectUrl);
        }
        this.previewObjectUrl = null;
        this.pdfPreviewUrl = null;
    }

    goBackToEdit(): void {
        this.cleanupPreviewUrl();
        this.error = null;
    }

    onCancel(): void {
        this.dialogRef.close(false);
    }

    private async extractErrorMessage(err: any, fallback: string): Promise<string> {
        if (err?.error instanceof Blob) {
            try {
                const text = await err.error.text();
                const parsed = JSON.parse(text);
                return parsed?.message || parsed?.error?.message || fallback;
            } catch {
                return fallback;
            }
        }
        return err?.error?.message || err?.message || fallback;
    }
}

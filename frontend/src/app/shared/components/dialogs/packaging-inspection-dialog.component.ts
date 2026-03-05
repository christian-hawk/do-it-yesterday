import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { PdfViewerModule } from 'ng2-pdf-viewer';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { CalendarModule } from 'primeng/calendar';
import { Textarea } from 'primeng/inputtextarea';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { APP_CONFIG } from '@environments/environment';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

export interface ShipmentProduct {
    id: string;
    productName: string;
    batchLotNumber?: string;
    productCode?: string;
}

interface ClientUserOption {
    userId: string;
    userEmail: string;
    userRole: string;
}

@Component({
    selector: 'app-packaging-inspection-dialog',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        DialogModule,
        ButtonModule,
        DropdownModule,
        InputTextModule,
        CalendarModule,
        Textarea,
        PdfViewerModule,
    ],
    template: `
        <div class="space-y-4" style="min-width: 800px; max-width: 1200px;">
            <div *ngIf="loadingProducts" class="text-center py-8">
                <i class="pi pi-spin pi-spinner text-3xl text-blue-500"></i>
                <p class="mt-2 text-gray-600">Loading products...</p>
            </div>

            <div *ngIf="!loadingProducts && products.length === 0" class="text-center py-8">
                <i class="pi pi-exclamation-triangle text-3xl text-yellow-500"></i>
                <p class="mt-2 text-gray-600">No products found for this shipment</p>
            </div>

            <form *ngIf="!loadingProducts && products.length > 0" [formGroup]="form" class="space-y-4">
                <div>
                    <label class="block mb-2 font-medium text-gray-700">Product</label>
                    <p-dropdown
                        formControlName="productId"
                        [options]="productOptions"
                        placeholder="Select a product"
                        styleClass="w-full"
                        [showClear]="true"
                    ></p-dropdown>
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

                    <div *ngIf="error" class="p-3 bg-red-50 border border-red-200 rounded-lg">
                        <p class="text-sm text-red-600">{{ error }}</p>
                    </div>

                    <div class="flex justify-end gap-2 mt-2">
                        <p-button label="Back" severity="secondary" [outlined]="true" icon="pi pi-arrow-left" (onClick)="goBackToEdit()" />
                        <p-button
                            label="Save"
                            severity="success"
                            icon="pi pi-save"
                            (onClick)="savePdf()"
                            [loading]="saving"
                            [disabled]="saving"
                        />
                    </div>
                </ng-container>

                <ng-template #editState>
                    <div class="space-y-6" *ngIf="form.get('productId')?.value">
                        <!-- Section 1: Receiving -->
                        <div class="border border-gray-300 rounded-lg p-4">
                            <h3 class="text-lg font-semibold mb-4 text-gray-800">Section 1: Receiving</h3>
                            <div class="grid grid-cols-2 gap-4">
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Receiving Date</label>
                                    <p-calendar
                                        formControlName="receivingDate"
                                        styleClass="w-full"
                                        dateFormat="yy-mm-dd"
                                        placeholder="Default: today"
                                    ></p-calendar>
                                </div>
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Receiving #</label>
                                    <input
                                        pInputText
                                        formControlName="receivingNumber"
                                        class="w-full"
                                        placeholder="Default: N/A"
                                        [readonly]="lockedFields.receivingNumber"
                                        [disabled]="lockedFields.receivingNumber"
                                        [ngClass]="lockedFields.receivingNumber ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                    />
                                </div>

                                <div class="form-field col-span-2">
                                    <label class="block mb-2 font-medium text-gray-700">Brand, Product Name, Strength/Size</label>
                                    <input
                                        pInputText
                                        formControlName="brandProductNameStrength"
                                        class="w-full"
                                        [readonly]="lockedFields.brandProductNameStrength"
                                        [disabled]="lockedFields.brandProductNameStrength"
                                        [ngClass]="lockedFields.brandProductNameStrength ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                    />
                                </div>

                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Item # Code</label>
                                    <input
                                        pInputText
                                        formControlName="itemCode"
                                        class="w-full"
                                        [readonly]="lockedFields.itemCode"
                                        [disabled]="lockedFields.itemCode"
                                        [ngClass]="lockedFields.itemCode ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                    />
                                </div>

                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Lot #</label>
                                    <input
                                        pInputText
                                        formControlName="lotNumberPrimary"
                                        class="w-full"
                                        [readonly]="lockedFields.lotNumberPrimary"
                                        [disabled]="lockedFields.lotNumberPrimary"
                                        [ngClass]="lockedFields.lotNumberPrimary ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                    />
                                </div>

                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Quantity Received</label>
                                    <input pInputText formControlName="quantityReceived" class="w-full" />
                                </div>

                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Damages</label>
                                    <input pInputText formControlName="damages" class="w-full" />
                                </div>

                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Samples (incl. Retains)</label>
                                    <input pInputText formControlName="sampleIncludingRetains" class="w-full" />
                                </div>

                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Quantity available for Disposition</label>
                                    <input
                                        pInputText
                                        formControlName="quantityAvailableForDisposition"
                                        class="w-full"
                                        [readonly]="lockedFields.quantityAvailableForDisposition"
                                        [disabled]="lockedFields.quantityAvailableForDisposition"
                                        [ngClass]="lockedFields.quantityAvailableForDisposition ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                    />
                                </div>
                            </div>
                        </div>

                        <!-- Section 2: Product Inspection -->
                        <div class="border border-gray-300 rounded-lg p-4">
                            <h3 class="text-lg font-semibold mb-4 text-gray-800">Section 2: Product Inspection</h3>

                            <div class="grid grid-cols-2 gap-4">
                                <div class="form-field col-span-2">
                                    <label class="block mb-2 font-medium text-gray-700">Product Visual Inspection Found to be Acceptable</label>
                                    <p-dropdown
                                        formControlName="productVisualInspectionAcceptable"
                                        [options]="yesNoOptions"
                                        placeholder="Default: Yes"
                                        styleClass="w-full"
                                    ></p-dropdown>
                                </div>
                            </div>

                            <div class="overflow-x-auto mt-4">
                                <table class="w-full border border-gray-200 text-sm">
                                    <thead class="bg-gray-50">
                                        <tr>
                                            <th class="border border-gray-200 p-2 text-left"></th>
                                            <th class="border border-gray-200 p-2 text-left">Primary</th>
                                            <th class="border border-gray-200 p-2 text-left">Secondary</th>
                                            <th class="border border-gray-200 p-2 text-left">Insert</th>
                                            <th class="border border-gray-200 p-2 text-left">French Insert</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr>
                                            <td class="border border-gray-200 p-2">DIN / NPN # As Shown</td>
                                            <td class="border border-gray-200 p-2">
                                                <input
                                                    pInputText
                                                    class="w-full"
                                                    formControlName="dinNpnPrimary"
                                                    [readonly]="lockedFields.dinNpnPrimary"
                                                    [disabled]="lockedFields.dinNpnPrimary"
                                                    [ngClass]="lockedFields.dinNpnPrimary ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                                />
                                            </td>
                                            <td class="border border-gray-200 p-2">
                                                <input
                                                    pInputText
                                                    class="w-full"
                                                    formControlName="dinNpnSecondary"
                                                    [readonly]="lockedFields.dinNpnSecondary"
                                                    [disabled]="lockedFields.dinNpnSecondary"
                                                    [ngClass]="lockedFields.dinNpnSecondary ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                                />
                                            </td>
                                            <td class="border border-gray-200 p-2">
                                                <input
                                                    pInputText
                                                    class="w-full"
                                                    formControlName="dinNpnInsert"
                                                    [readonly]="lockedFields.dinNpnInsert"
                                                    [disabled]="lockedFields.dinNpnInsert"
                                                    [ngClass]="lockedFields.dinNpnInsert ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                                />
                                            </td>
                                            <td class="border border-gray-200 p-2">
                                                <input
                                                    pInputText
                                                    class="w-full"
                                                    formControlName="dinNpnFrenchInsert"
                                                    [readonly]="lockedFields.dinNpnFrenchInsert"
                                                    [disabled]="lockedFields.dinNpnFrenchInsert"
                                                    [ngClass]="lockedFields.dinNpnFrenchInsert ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                                />
                                            </td>
                                        </tr>
                                        <tr>
                                            <td class="border border-gray-200 p-2">Lot # As Shown</td>
                                            <td class="border border-gray-200 p-2">
                                                <input
                                                    pInputText
                                                    class="w-full"
                                                    formControlName="lotNumberPrimary"
                                                    [readonly]="lockedFields.lotNumberPrimary"
                                                    [disabled]="lockedFields.lotNumberPrimary"
                                                    [ngClass]="lockedFields.lotNumberPrimary ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                                />
                                            </td>
                                            <td class="border border-gray-200 p-2">
                                                <input
                                                    pInputText
                                                    class="w-full"
                                                    formControlName="lotNumberSecondary"
                                                    [readonly]="lockedFields.lotNumberSecondary"
                                                    [disabled]="lockedFields.lotNumberSecondary"
                                                    [ngClass]="lockedFields.lotNumberSecondary ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                                />
                                            </td>
                                            <td class="border border-gray-200 p-2">
                                                <input
                                                    pInputText
                                                    class="w-full"
                                                    formControlName="lotNumberInsert"
                                                    [readonly]="lockedFields.lotNumberInsert"
                                                    [disabled]="lockedFields.lotNumberInsert"
                                                    [ngClass]="lockedFields.lotNumberInsert ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                                />
                                            </td>
                                            <td class="border border-gray-200 p-2">
                                                <input
                                                    pInputText
                                                    class="w-full"
                                                    formControlName="lotNumberFrenchInsert"
                                                    [readonly]="lockedFields.lotNumberFrenchInsert"
                                                    [disabled]="lockedFields.lotNumberFrenchInsert"
                                                    [ngClass]="lockedFields.lotNumberFrenchInsert ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''"
                                                />
                                            </td>
                                        </tr>
                                        <tr>
                                            <td class="border border-gray-200 p-2">Expiry Date As Shown</td>
                                            <td class="border border-gray-200 p-2"><input pInputText class="w-full" formControlName="expiryDatePrimary" /></td>
                                            <td class="border border-gray-200 p-2"><input pInputText class="w-full" formControlName="expiryDateSecondary" /></td>
                                            <td class="border border-gray-200 p-2"><input pInputText class="w-full" formControlName="expiryDateInsert" /></td>
                                            <td class="border border-gray-200 p-2"><input pInputText class="w-full" formControlName="expiryDateFrenchInsert" /></td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            <div class="grid grid-cols-2 gap-4 mt-4">
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Inspected by</label>
                                    <p-dropdown
                                        formControlName="inspectedByUserId"
                                        [options]="clientUserOptions"
                                        placeholder="Select user"
                                        styleClass="w-full"
                                        [showClear]="true"
                                        [disabled]="loadingClientUsers"
                                    ></p-dropdown>
                                </div>
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Date</label>
                                    <p-calendar formControlName="inspectionDate" styleClass="w-full" dateFormat="yy-mm-dd" placeholder="Default: today"></p-calendar>
                                </div>

                                <div class="form-field col-span-2">
                                    <label class="block mb-2 font-medium text-gray-700">Comments</label>
                                    <textarea pInputTextarea rows="3" formControlName="comments" class="w-full"></textarea>
                                </div>
                            </div>
                        </div>

                        <!-- Section 3: Packaging Component Codes -->
                        <div class="border border-gray-300 rounded-lg p-4">
                            <h3 class="text-lg font-semibold mb-4 text-gray-800">Section 3: Packaging Component</h3>

                            <div class="grid grid-cols-2 gap-4">
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Primary Front Label Code</label>
                                    <input pInputText formControlName="primaryFrontLabelCode" class="w-full" />
                                </div>
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Primary Back Label Code</label>
                                    <input pInputText formControlName="primaryBackLabelCode" class="w-full" />
                                </div>
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Secondary Carton Code</label>
                                    <input pInputText formControlName="secondaryCartonCode" class="w-full" />
                                </div>
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Insert Code on Insert</label>
                                    <input pInputText formControlName="insertCodeOnInsert" class="w-full" />
                                </div>
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Insert Code on French Insert</label>
                                    <input pInputText formControlName="insertCodeOnFrenchInsert" class="w-full" />
                                </div>
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Other component codes</label>
                                    <input pInputText formControlName="otherComponentCodes" class="w-full" />
                                </div>
                                
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Inspected by</label>
                                    <p-dropdown
                                        formControlName="packagingInspectedByUserId"
                                        [options]="clientUserOptions"
                                        placeholder="Select user"
                                        styleClass="w-full"
                                        [showClear]="true"
                                        [disabled]="loadingClientUsers"
                                    ></p-dropdown>
                                </div>
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Date</label>
                                    <p-calendar formControlName="packagingInspectionDate" styleClass="w-full" dateFormat="yy-mm-dd" placeholder="Default: today"></p-calendar>
                                </div>
                            </div>
                        </div>

                        <!-- Section 4: QCO Packaging Component Approvals -->
                        <div class="border border-gray-300 rounded-lg p-4">
                            <h3 class="text-lg font-semibold mb-4 text-gray-800">Section 4: QCO Packaging Component Approvals</h3>
                            <div class="grid grid-cols-2 gap-4">
                                <div class="form-field col-span-2">
                                    <label class="block mb-2 font-medium text-gray-700">Meets Packaging Inspection</label>
                                    <p-dropdown
                                        formControlName="meetsPackagingInspection"
                                        [options]="yesNoOptions"
                                        placeholder="Default: Yes"
                                        styleClass="w-full"
                                    ></p-dropdown>
                                </div>
                                <div class="form-field col-span-2">
                                    <label class="block mb-2 font-medium text-gray-700">Deviation #</label>
                                    <input pInputText formControlName="deviationNumber" class="w-full" />
                                </div>
                                <div class="form-field col-span-2">
                                    <label class="block mb-2 font-medium text-gray-700">Meets Unique Identifier Certificate (as per QR-018)</label>
                                    <p-dropdown
                                        formControlName="meetsUniqueIdentifierCertificate"
                                        [options]="yesNoOptions"
                                        placeholder="Default: Yes"
                                        styleClass="w-full"
                                    ></p-dropdown>
                                </div>
                                <div class="form-field col-span-2">
                                    <label class="block mb-2 font-medium text-gray-700">
                                        Physical UIC confirmed(e.g. through pictures), if applicable
                                    </label>
                                    <p-dropdown
                                        formControlName="physicalUicConfirmed"
                                        [options]="yesNoOptions"
                                        placeholder=""
                                        styleClass="w-full"
                                        [showClear]="true"
                                    ></p-dropdown>
                                </div>
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Approved by</label>
                                    <p-dropdown
                                        formControlName="approvedByUserId"
                                        [options]="clientUserOptions"
                                        placeholder="Select user"
                                        styleClass="w-full"
                                        [showClear]="true"
                                        [disabled]="loadingClientUsers"
                                    ></p-dropdown>
                                </div>
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Signature Reason</label>
                                    <input pInputText formControlName="signatureReason" class="w-full" placeholder="Default: N/A" />
                                </div>
                                <div class="form-field">
                                    <label class="block mb-2 font-medium text-gray-700">Date (Record Approval)</label>
                                    <p-calendar formControlName="recordApprovalDate" styleClass="w-full" dateFormat="yy-mm-dd" placeholder="Default: today"></p-calendar>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div *ngIf="error" class="p-3 bg-red-50 border border-red-200 rounded-lg">
                        <p class="text-sm text-red-600">{{ error }}</p>
                    </div>

                    <div class="flex justify-end gap-2 mt-6">
                        <p-button label="Cancel" severity="secondary" [outlined]="true" (onClick)="closeDialog()" />
                        <p-button
                            label="Generate PDF"
                            severity="primary"
                            icon="pi pi-file-pdf"
                            (onClick)="generatePdf()"
                            [disabled]="!form.valid || generating"
                            [loading]="generating"
                        />
                    </div>
                </ng-template>
            </form>
        </div>
    `,
})
export class PackagingInspectionDialogComponent implements OnInit {
    private readonly http = inject(HttpClient);
    private readonly fb = inject(FormBuilder);
    private readonly config = inject(DynamicDialogConfig);
    private readonly ref = inject(DynamicDialogRef);
    private readonly destroyRef = inject(DestroyRef);

    shipmentId: string = '';
    clientName: string | null = null;
    form: FormGroup;
    products: ShipmentProduct[] = [];
    productOptions: Array<{ label: string; value: string }> = [];
    clientUsers: ClientUserOption[] = [];
    clientUserOptions: Array<{ label: string; value: string }> = [];
    loadingProducts = false;
    loadingFormData = false;
    loadingClientUsers = false;
    generating = false;
    saving = false;
    error: string | null = null;

    lockedFields: {
        receivingNumber: boolean;
        brandProductNameStrength: boolean;
        itemCode: boolean;
        dinNpnPrimary: boolean;
        dinNpnSecondary: boolean;
        dinNpnInsert: boolean;
        dinNpnFrenchInsert: boolean;
        lotNumberPrimary: boolean;
        lotNumberSecondary: boolean;
        lotNumberInsert: boolean;
        lotNumberFrenchInsert: boolean;
        quantityAvailableForDisposition: boolean;
    } = {
            receivingNumber: false,
            brandProductNameStrength: false,
            itemCode: false,
            dinNpnPrimary: false,
            dinNpnSecondary: false,
            dinNpnInsert: false,
            dinNpnFrenchInsert: false,
            lotNumberPrimary: false,
            lotNumberSecondary: false,
            lotNumberInsert: false,
            lotNumberFrenchInsert: false,
            quantityAvailableForDisposition: false,
        };

    pdfBlob: Blob | null = null;
    pdfPreviewUrl: string | null = null;
    private previewObjectUrl: string | null = null;

    yesNoOptions = [
        { label: 'Yes', value: 'Yes' },
        { label: 'No', value: 'No' },
    ];

    private parseCalendarDate(value: any, fallback: Date | null = null): Date | null {
        if (!value) return fallback;
        const date = value instanceof Date ? value : new Date(value);
        return Number.isNaN(date.getTime()) ? fallback : date;
    }

    private isMeaningfulValue(value: any): boolean {
        if (value === null || value === undefined) return false;
        const normalized = String(value).trim().toUpperCase();
        return normalized.length > 0 && normalized !== 'N/A' && normalized !== 'NA';
    }

    private resetLockedFields(): void {
        this.lockedFields = {
            receivingNumber: false,
            brandProductNameStrength: false,
            itemCode: false,
            dinNpnPrimary: false,
            dinNpnSecondary: false,
            dinNpnInsert: false,
            dinNpnFrenchInsert: false,
            lotNumberPrimary: false,
            lotNumberSecondary: false,
            lotNumberInsert: false,
            lotNumberFrenchInsert: false,
            quantityAvailableForDisposition: false,
        };

        const lockableKeys: Array<keyof PackagingInspectionDialogComponent['lockedFields']> = [
            'receivingNumber',
            'brandProductNameStrength',
            'itemCode',
            'dinNpnPrimary',
            'dinNpnSecondary',
            'dinNpnInsert',
            'dinNpnFrenchInsert',
            'lotNumberPrimary',
            'lotNumberSecondary',
            'lotNumberInsert',
            'lotNumberFrenchInsert',
            'quantityAvailableForDisposition',
        ];

        lockableKeys.forEach((key) => {
            const ctrl = this.form.get(key as string);
            if (!ctrl) return;
            ctrl.enable({ emitEvent: false });
        });
    }

    private loadClientUsers(): void {
        this.loadingClientUsers = true;

        this.http
            .get<any>(`${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/client-users`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (res) => {
                    let rawUsers: any[] = [];
                    if (Array.isArray(res?.data)) {
                        rawUsers = res.data;
                    } else if (Array.isArray(res?.data?.data)) {
                        rawUsers = res.data.data;
                    }

                    this.clientUsers = rawUsers;
                    this.clientUserOptions = this.clientUsers.map((u) => ({
                        label: u.userEmail,
                        value: u.userId,
                    }));

                    const inspectedBy = this.form.get('inspectedBy')?.value;
                    if (inspectedBy && !this.form.get('inspectedByUserId')?.value) {
                        const match = this.clientUsers.find((u) => u.userEmail === inspectedBy);
                        if (match) {
                            this.form.patchValue({ inspectedByUserId: match.userId }, { emitEvent: false });
                        }
                    }

                    const packagingInspectedBy = this.form.get('packagingInspectedBy')?.value;
                    if (packagingInspectedBy && !this.form.get('packagingInspectedByUserId')?.value) {
                        const match = this.clientUsers.find((u) => u.userEmail === packagingInspectedBy);
                        if (match) {
                            this.form.patchValue({ packagingInspectedByUserId: match.userId }, { emitEvent: false });
                        }
                    }

                    const approvedBy = this.form.get('approvedBy')?.value;
                    if (approvedBy && !this.form.get('approvedByUserId')?.value) {
                        const match = this.clientUsers.find((u) => u.userEmail === approvedBy);
                        if (match) {
                            this.form.patchValue({ approvedByUserId: match.userId }, { emitEvent: false });
                        }
                    }
                },
                error: (err) => {
                    console.error('Error loading client users:', err);
                },
                complete: () => {
                    this.loadingClientUsers = false;
                },
            });
    }

    constructor(private readonly formBuilder: FormBuilder) {
        this.form = this.formBuilder.group({
            productId: ['', Validators.required],
            // Section 1: Receiving (all optional)
            receivingDate: [new Date()],
            receivingNumber: [''],
            brandProductNameStrength: [''],
            itemCode: [''],
            quantityReceived: [''],
            damages: ['0'],
            sampleIncludingRetains: ['0'],
            // Section 2: Product Inspection (all optional)
            productVisualInspectionAcceptable: [''],
            dinNpnPrimary: [''],
            dinNpnSecondary: [''],
            dinNpnInsert: [''],
            dinNpnFrenchInsert: [''],
            lotNumberPrimary: [''],
            lotNumberSecondary: [''],
            lotNumberInsert: [''],
            lotNumberFrenchInsert: [''],
            expiryDatePrimary: [''],
            expiryDateSecondary: [''],
            expiryDateInsert: [''],
            expiryDateFrenchInsert: [''],
            comments: [''],
            inspectedBy: [''],
            inspectedByUserId: [null],
            inspectionDate: [null],
            // Section 3: Packaging Component (all optional)
            primaryFrontLabelCode: ['N/A'],
            primaryBackLabelCode: ['N/A'],
            secondaryCartonCode: ['N/A'],
            insertCodeOnInsert: ['N/A'],
            insertCodeOnFrenchInsert: ['N/A'],
            otherComponentCodes: ['N/A'],
            packagingInspectedBy: [''],
            packagingInspectedByUserId: [null],
            packagingInspectionDate: [null],
            // Section 4: QCO Approvals (all optional)
            meetsPackagingInspection: [''],
            deviationNumber: [''],
            meetsUniqueIdentifierCertificate: [''],
            physicalUicConfirmed: [''],
            approvedBy: [''],
            approvedByUserId: [null],
            signatureReason: [''],
            recordApprovalDate: [new Date()],

            quantityAvailableForDisposition: [''],
        });
    }

    ngOnInit(): void {
        this.shipmentId = this.config.data?.shipmentId;

        if (!this.shipmentId) {
            this.error = 'No shipment ID provided';
            return;
        }

        this.loadProducts();
        this.loadClientUsers();

        this.form
            .get('productId')
            ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((productId: string) => {
                if (productId) {
                    this.loadPackagingInspectionFormData(productId);
                }
            });

        this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.updateQuantityAvailableForDisposition();
        });
    }

    private loadProducts(): void {
        this.loadingProducts = true;

        this.http
            .get<{ data?: { data?: { products?: ShipmentProduct[]; clientName?: string | null } } }>(
                `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/test-request-form/data`
            )
            .subscribe({
                next: (response) => {
                    const data = (response as any)?.data?.data ?? (response as any)?.data;
                    this.products = data?.products || [];
                    this.clientName = data?.clientName || null;
                    this.productOptions = this.products.map((p: any) => ({
                        value: p.id,
                        label: `${p.productName || 'N/A'} - ${p.productCode || 'N/A'}`,
                    }));
                    this.loadingProducts = false;

                    if (this.products.length === 0) {
                        this.error = 'No products found for this shipment';
                    }
                },
                error: async (err) => {
                    console.error('Error loading products:', err);
                    this.error = await this.extractErrorMessage(err, 'Failed to load products. Please try again.');
                    this.loadingProducts = false;
                },
            });
    }

    private loadPackagingInspectionFormData(productId: string): void {
        this.loadingFormData = true;
        this.error = null;

        this.http
            .get<{ data: any }>(
                `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/products/${productId}/packaging-inspection-form/data`,
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    const data = (response as any)?.data?.data ?? (response as any)?.data;
                    if (!data) {
                        this.resetLockedFields();
                        return;
                    }

                    const receivingDate = this.parseCalendarDate(data.receivingDate, new Date());
                    const inspectionDate = this.parseCalendarDate(data.inspectionDate, null);
                    const packagingInspectionDate = this.parseCalendarDate(data.packagingInspectionDate, null);
                    const recordApprovalDate = this.parseCalendarDate(data.recordApprovalDate, new Date());

                    this.form.patchValue({
                        receivingDate,
                        receivingNumber: data.receivingNumber || '',
                        brandProductNameStrength: data.brandProductNameStrength || '',
                        itemCode: data.itemCode || '',
                        quantityReceived: data.quantityReceived || '',
                        damages: data.damages ?? '0',
                        sampleIncludingRetains: data.sampleIncludingRetains ?? '0',
                        quantityAvailableForDisposition: data.quantityAvailableForDisposition || '',

                        productVisualInspectionAcceptable: data.productVisualInspectionAcceptable || 'Yes',
                        dinNpnPrimary: data.dinNpnPrimary || '',
                        dinNpnSecondary: data.dinNpnSecondary || 'N/A',
                        dinNpnInsert: data.dinNpnInsert || 'N/A',
                        dinNpnFrenchInsert: data.dinNpnFrenchInsert || 'N/A',
                        lotNumberPrimary: data.lotNumberPrimary || '',
                        lotNumberSecondary: data.lotNumberSecondary || 'N/A',
                        lotNumberInsert: data.lotNumberInsert || 'N/A',
                        lotNumberFrenchInsert: data.lotNumberFrenchInsert || 'N/A',
                        expiryDatePrimary: data.expiryDatePrimary || '',
                        expiryDateSecondary: data.expiryDateSecondary || 'N/A',
                        expiryDateInsert: data.expiryDateInsert || 'N/A',
                        expiryDateFrenchInsert: data.expiryDateFrenchInsert || 'N/A',
                        comments: data.comments || '',

                        primaryFrontLabelCode: data.primaryFrontLabelCode || 'N/A',
                        primaryBackLabelCode: data.primaryBackLabelCode || 'N/A',
                        secondaryCartonCode: data.secondaryCartonCode || 'N/A',
                        insertCodeOnInsert: data.insertCodeOnInsert || 'N/A',
                        insertCodeOnFrenchInsert: data.insertCodeOnFrenchInsert || 'N/A',
                        otherComponentCodes: data.otherComponentCodes || 'N/A',

                        inspectedBy: data.inspectedBy || '',
                        inspectedByUserId:
                            data.inspectedBy && this.clientUsers.length > 0
                                ? this.clientUsers.find((u) => u.userEmail === data.inspectedBy)?.userId ?? null
                                : null,
                        inspectionDate,
                        packagingInspectedBy: data.packagingInspectedBy || '',
                        packagingInspectedByUserId:
                            data.packagingInspectedBy && this.clientUsers.length > 0
                                ? this.clientUsers.find((u) => u.userEmail === data.packagingInspectedBy)?.userId ?? null
                                : null,
                        packagingInspectionDate,

                        meetsPackagingInspection: data.meetsPackagingInspection || 'Yes',
                        deviationNumber: data.deviationNumber || '',
                        meetsUniqueIdentifierCertificate: data.meetsUniqueIdentifierCertificate || 'Yes',
                        physicalUicConfirmed: data.physicalUicConfirmed || '',
                        approvedBy: data.approvedBy || '',
                        approvedByUserId:
                            data.approvedBy && this.clientUsers.length > 0
                                ? this.clientUsers.find((u) => u.userEmail === data.approvedBy)?.userId ?? null
                                : null,
                        signatureReason: data.signatureReason || '',
                        recordApprovalDate,
                    });

                    this.lockedFields = {
                        receivingNumber: this.isMeaningfulValue(data.receivingNumber),
                        brandProductNameStrength: this.isMeaningfulValue(data.brandProductNameStrength),
                        itemCode: this.isMeaningfulValue(data.itemCode),
                        dinNpnPrimary: this.isMeaningfulValue(data.dinNpnPrimary),
                        dinNpnSecondary: this.isMeaningfulValue(data.dinNpnSecondary),
                        dinNpnInsert: this.isMeaningfulValue(data.dinNpnInsert),
                        dinNpnFrenchInsert: this.isMeaningfulValue(data.dinNpnFrenchInsert),
                        lotNumberPrimary: this.isMeaningfulValue(data.lotNumberPrimary),
                        lotNumberSecondary: this.isMeaningfulValue(data.lotNumberSecondary),
                        lotNumberInsert: this.isMeaningfulValue(data.lotNumberInsert),
                        lotNumberFrenchInsert: this.isMeaningfulValue(data.lotNumberFrenchInsert),
                        quantityAvailableForDisposition: this.isMeaningfulValue(data.quantityAvailableForDisposition),
                    };

                    const lockableKeys: Array<keyof PackagingInspectionDialogComponent['lockedFields']> = [
                        'receivingNumber',
                        'brandProductNameStrength',
                        'itemCode',
                        'dinNpnPrimary',
                        'dinNpnSecondary',
                        'dinNpnInsert',
                        'dinNpnFrenchInsert',
                        'lotNumberPrimary',
                        'lotNumberSecondary',
                        'lotNumberInsert',
                        'lotNumberFrenchInsert',
                        'quantityAvailableForDisposition',
                    ];

                    lockableKeys.forEach((key) => {
                        const ctrl = this.form.get(key as string);
                        if (!ctrl) return;
                        if (this.lockedFields[key]) {
                            ctrl.disable({ emitEvent: false });
                        } else {
                            ctrl.enable({ emitEvent: false });
                        }
                    });

                    this.updateQuantityAvailableForDisposition();
                },
                error: async (err) => {
                    console.error('Error loading packaging inspection form data:', err);
                    this.resetLockedFields();
                    this.error = await this.extractErrorMessage(err, 'Failed to load packaging inspection data. Please try again.');
                },
                complete: () => {
                    this.loadingFormData = false;
                },
            });
    }

    private updateQuantityAvailableForDisposition(): void {
        const quantityReceived = Number.parseFloat(this.form.get('quantityReceived')?.value) || 0;
        const damages = Number.parseFloat(this.form.get('damages')?.value) || 0;
        const samples = Number.parseFloat(this.form.get('sampleIncludingRetains')?.value) || 0;
        const calculated = quantityReceived - (damages + samples);

        this.form.patchValue(
            { quantityAvailableForDisposition: calculated.toString() },
            { emitEvent: false },
        );
    }

    async generatePdf(): Promise<void> {
        if (!this.form.valid) {
            this.error = 'Please fill in all required fields';
            return;
        }

        this.generating = true;
        this.error = null;

        try {
            const formData = this.form.getRawValue();
            const productId = formData.productId;

            delete formData.productId;

            if (this.clientName && this.clientName.trim()) {
                formData.clientName = this.clientName.trim();
            }

            const inspectedByUser = this.clientUsers.find((u) => u.userId === formData.inspectedByUserId);
            if (inspectedByUser) {
                formData.inspectedBy = inspectedByUser.userEmail;
            }
            const packagingInspectedByUser = this.clientUsers.find((u) => u.userId === formData.packagingInspectedByUserId);
            if (packagingInspectedByUser) {
                formData.packagingInspectedBy = packagingInspectedByUser.userEmail;
            }
            const approvedByUser = this.clientUsers.find((u) => u.userId === formData.approvedByUserId);
            if (approvedByUser) {
                formData.approvedBy = approvedByUser.userEmail;
            }

            // Format date fields
            Object.keys(formData).forEach((key) => {
                if (formData[key] instanceof Date) {
                    formData[key] = formData[key].toISOString().split('T')[0];
                }
            });

            // Call backend API
            const response = await this.http
                .post(
                    `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/products/${productId}/generate-packaging-inspection-pdf`,
                    formData,
                    { responseType: 'blob', withCredentials: true }
                )
                .toPromise();

            if (response) {
                const blob = new Blob([response], { type: 'application/pdf' });
                this.pdfBlob = blob;
                this.setPreviewFromBlob(blob);
            }
        } catch (err: any) {
            console.error('Error generating PDF:', err);
            this.error = await this.extractErrorMessage(err, 'Failed to generate PDF. Please try again.');
        } finally {
            this.generating = false;
        }
    }

    async savePdf(): Promise<void> {
        if (this.saving) {
            return;
        }

        this.saving = true;
        this.error = null;

        try {
            const raw = this.form.getRawValue();
            const productId = raw.productId;

            const formData: Record<string, any> = { ...raw };
            delete formData.productId;

            if (this.clientName && this.clientName.trim()) {
                formData.clientName = this.clientName.trim();
            }

            const inspectedByUser = this.clientUsers.find((u) => u.userId === formData.inspectedByUserId);
            if (inspectedByUser) {
                formData.inspectedBy = inspectedByUser.userEmail;
            }
            const packagingInspectedByUser = this.clientUsers.find((u) => u.userId === formData.packagingInspectedByUserId);
            if (packagingInspectedByUser) {
                formData.packagingInspectedBy = packagingInspectedByUser.userEmail;
            }
            const approvedByUser = this.clientUsers.find((u) => u.userId === formData.approvedByUserId);
            if (approvedByUser) {
                formData.approvedBy = approvedByUser.userEmail;
            }

            Object.keys(formData).forEach((key) => {
                if (formData[key] instanceof Date) {
                    formData[key] = formData[key].toISOString().split('T')[0];
                }
            });

            await this.http
                .post(
                    `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/products/${productId}/packaging-inspection-form/save`,
                    formData,
                    { withCredentials: true },
                )
                .toPromise();

            setTimeout(() => {
                this.ref.close(true);
            }, 100);
        } catch (err: any) {
            console.error('Error saving packaging inspection PDF:', err);
            this.error = await this.extractErrorMessage(err, 'Failed to save PDF. Please try again.');
        } finally {
            this.saving = false;
        }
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

    closeDialog(): void {
        this.cleanupPreviewUrl();
        this.ref.close(false);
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

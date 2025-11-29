import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { CalendarModule } from 'primeng/calendar';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { APP_CONFIG } from '@environments/environment';

export interface ShipmentProduct {
    id: string;
    productName: string;
    batchLotNumber: string;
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
    ],
    template: `
        <div class="space-y-4">
            <div *ngIf="loadingProducts" class="text-center py-8">
                <i class="pi pi-spin pi-spinner text-3xl text-blue-500"></i>
                <p class="mt-2 text-gray-600">Loading products...</p>
            </div>

            <div *ngIf="!loadingProducts && products.length === 0" class="text-center py-8">
                <i class="pi pi-exclamation-triangle text-3xl text-yellow-500"></i>
                <p class="mt-2 text-gray-600">No products found for this shipment</p>
            </div>

            <form [formGroup]="form" class="space-y-6" *ngIf="!loadingProducts && products.length > 0">
                

                <!-- Section 1: Receiving -->
                <div class="border border-gray-300 rounded-lg p-4">
                    <h3 class="text-lg font-semibold mb-4 text-gray-800">Section 1: Receiving</h3>
                    <div class="grid grid-cols-2 gap-4">
                        <div class="form-field">
                            <label class="block mb-2 font-medium text-gray-700">Receiving Number #</label>
                            <input pInputText formControlName="receivingNumber" class="w-full" placeholder="Default: N/A" />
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
                        <div class="form-field">
                            <label class="block mb-2 font-medium text-gray-700">Inspected by</label>
                            <input pInputText formControlName="inspectedBy" class="w-full" placeholder="Default: N/A" />
                        </div>
                        <div class="form-field">
                            <label class="block mb-2 font-medium text-gray-700">Date</label>
                            <p-calendar formControlName="inspectionDate" styleClass="w-full" dateFormat="yy-mm-dd" placeholder="Default: N/A"></p-calendar>
                        </div>
                    </div>
                </div>

                <!-- Section 3: Packaging Component -->
                <div class="border border-gray-300 rounded-lg p-4">
                    <h3 class="text-lg font-semibold mb-4 text-gray-800">Section 3: Packaging Component</h3>
                    <div class="grid grid-cols-2 gap-4">
                        <div class="form-field">
                            <label class="block mb-2 font-medium text-gray-700">Inspected by</label>
                            <input pInputText formControlName="packagingInspectedBy" class="w-full" placeholder="Default: N/A" />
                        </div>
                        <div class="form-field">
                            <label class="block mb-2 font-medium text-gray-700">Date</label>
                            <p-calendar formControlName="packagingInspectionDate" styleClass="w-full" dateFormat="yy-mm-dd" placeholder="Default: N/A"></p-calendar>
                        </div>
                    </div>
                </div>

                <!-- Section 4: QCO Packaging Component Approvals -->
                <div class="border border-gray-300 rounded-lg p-4">
                    <h3 class="text-lg font-semibold mb-4 text-gray-800">Section 4: QCO Packaging Component Approvals</h3>
                    <div class="grid grid-cols-2 gap-4">
                        <div class="form-field col-span-2">
                            <label class="block mb-2 font-medium text-gray-700">Meets Unique Identifier Certificate (as per QR-018)</label>
                            <p-dropdown
                                formControlName="meetsUniqueIdentifierCertificate"
                                [options]="yesNoOptions"
                                placeholder="Default: Yes"
                                styleClass="w-full"
                            ></p-dropdown>
                        </div>
                        <div class="form-field">
                            <label class="block mb-2 font-medium text-gray-700">Approved by</label>
                            <input pInputText formControlName="approvedBy" class="w-full" placeholder="Default: N/A" />
                        </div>
                        <div class="form-field">
                            <label class="block mb-2 font-medium text-gray-700">Signature Reason</label>
                            <input pInputText formControlName="signatureReason" class="w-full" placeholder="Default: N/A" />
                        </div>
                        <div class="form-field">
                            <label class="block mb-2 font-medium text-gray-700">Date (Record Approval)</label>
                            <p-calendar formControlName="recordApprovalDate" styleClass="w-full" dateFormat="yy-mm-dd" placeholder="Default: N/A"></p-calendar>
                        </div>
                    </div>
                </div>
            </form>

            <div *ngIf="error" class="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p class="text-sm text-red-600">{{ error }}</p>
            </div>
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
    `,
})
export class PackagingInspectionDialogComponent implements OnInit {
    private readonly http = inject(HttpClient);
    private readonly fb = inject(FormBuilder);
    private readonly config = inject(DynamicDialogConfig);
    private readonly ref = inject(DynamicDialogRef);

    shipmentId: string = '';
    form: FormGroup;
    products: ShipmentProduct[] = [];
    loadingProducts = false;
    generating = false;
    error: string | null = null;

    yesNoOptions = [
        { label: 'Yes', value: 'Yes' },
        { label: 'No', value: 'No' },
    ];

    constructor(private readonly formBuilder: FormBuilder) {
        this.form = this.formBuilder.group({
            productId: ['', Validators.required],
            // Section 1: Receiving (all optional)
            receivingNumber: [''],
            // Section 2: Product Inspection (all optional)
            productVisualInspectionAcceptable: [''],
            inspectedBy: [''],
            inspectionDate: [''],
            // Section 3: Packaging Component (all optional)
            packagingInspectedBy: [''],
            packagingInspectionDate: [''],
            // Section 4: QCO Approvals (all optional)
            meetsUniqueIdentifierCertificate: [''],
            approvedBy: [''],
            signatureReason: [''],
            recordApprovalDate: [''],
        });
    }

    ngOnInit(): void {
        this.shipmentId = this.config.data?.shipmentId;

        if (!this.shipmentId) {
            this.error = 'No shipment ID provided';
            return;
        }

        this.loadProducts();
    }

    private loadProducts(): void {
        this.loadingProducts = true;

        this.http
            .get<{ data: { data: { products: ShipmentProduct[] } } }>(
                `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/test-request-form/data`
            )
            .subscribe({
                next: (response) => {
                    this.products = response.data?.data?.products || [];
                    this.loadingProducts = false;
                    
                    // Auto-select first product
                    if (this.products.length > 0) {
                        this.form.patchValue({ productId: this.products[0].id });
                    } else {
                        this.error = 'No products found for this shipment';
                    }
                },
                error: (err) => {
                    console.error('Error loading products:', err);
                    this.error = err.error?.message || 'Failed to load products';
                    this.loadingProducts = false;
                },
            });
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
                    { responseType: 'blob' }
                )
                .toPromise();

            if (response) {
                // Download the PDF
                const blob = new Blob([response], { type: 'application/pdf' });
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `packaging-inspection-${productId}-${Date.now()}.pdf`;
                link.click();
                window.URL.revokeObjectURL(url);

                this.ref.close(true);
            }
        } catch (err: any) {
            console.error('Error generating PDF:', err);
            this.error = 'Failed to generate PDF. Please try again.';
        } finally {
            this.generating = false;
        }
    }

    closeDialog(): void {
        this.ref.close(false);
    }
}

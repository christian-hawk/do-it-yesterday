import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ShipmentService } from '@/app/core/services/shipment.service';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { APP_CONFIG } from '@environments/environment';

export interface ShipmentProduct {
    id: string;
    productName: string;
    batchLotNumber: string;
}

export interface TesterOrganization {
    id: string;
    organizationName: string;
    address?: string;
    country?: string;
}

@Component({
    selector: 'app-generate-test-request-from-shipment-dialog',
    standalone: true,
    imports: [CommonModule, FormsModule, DialogModule, ButtonModule, DropdownModule],
    template: `
        <div class="space-y-4">
            <div>
                <label class="block mb-2 font-medium text-gray-700">Select Product *</label>
                <p-dropdown
                    [(ngModel)]="selectedProductId"
                    [options]="shipmentProducts"
                    optionLabel="productName"
                    optionValue="id"
                    placeholder="Select a product"
                    styleClass="w-full"
                    [loading]="loadingProducts"
                    [filter]="true"
                    filterBy="productName"
                    (onChange)="onProductSelected()"
                >
                    <ng-template pTemplate="item" let-product>
                        <div class="py-2">
                            <div class="font-semibold">{{ product.productName }}</div>
                            <div class="text-sm text-gray-600">Batch: {{ product.batchLotNumber || 'N/A' }}</div>
                        </div>
                    </ng-template>
                </p-dropdown>
            </div>

            <div *ngIf="batchNumber" class="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div class="text-sm font-medium text-blue-900">Batch/Lot Number</div>
                <div class="text-sm text-blue-700 mt-1">{{ batchNumber }}</div>
            </div>

            <div>
                <label class="block mb-2 font-medium text-gray-700">Select Testing Laboratory *</label>
                <p-dropdown
                    [(ngModel)]="selectedTesterId"
                    [options]="testerOrganizations"
                    optionLabel="organizationName"
                    optionValue="id"
                    placeholder="Select a testing laboratory"
                    styleClass="w-full"
                    [loading]="loadingTesters"
                    [filter]="true"
                    filterBy="organizationName,address"
                    [disabled]="!selectedProductId"
                >
                    <ng-template pTemplate="item" let-tester>
                        <div class="py-2">
                            <div class="font-semibold">{{ tester.organizationName }}</div>
                            <div class="text-sm text-gray-600">{{ tester.address }}</div>
                            <div class="text-sm text-gray-500">{{ tester.country }}</div>
                        </div>
                    </ng-template>
                </p-dropdown>
            </div>

            <div>
                <label class="block mb-2 font-medium text-gray-700">Testing Type *</label>
                <p-dropdown
                    [(ngModel)]="selectedTestingType"
                    [options]="testingTypes"
                    optionLabel="label"
                    optionValue="value"
                    placeholder="Select testing type"
                    styleClass="w-full"
                    [disabled]="!selectedProductId"
                />
            </div>

            <div class="p-3 bg-green-50 border border-green-200 rounded-lg">
                <p class="text-sm text-green-700">
                    ℹ️ All testing laboratories will be included in the PDF. The selected laboratory and testing type will be pre-checked.
                </p>
            </div>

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
                [disabled]="!selectedProductId || !batchNumber || !selectedTesterId || !selectedTestingType || generating"
                [loading]="generating"
            />
        </div>
    `,
})
export class GenerateTestRequestFromShipmentDialogComponent implements OnInit {
    private readonly shipmentService = inject(ShipmentService);
    private readonly http = inject(HttpClient);
    private readonly config = inject(DynamicDialogConfig);
    private readonly ref = inject(DynamicDialogRef);

    shipmentId: string = '';
    shipmentProducts: ShipmentProduct[] = [];
    selectedProductId: string | null = null;
    batchNumber: string = '';
    testerOrganizations: TesterOrganization[] = [];
    selectedTesterId: string | null = null;
    selectedTestingType: string | null = null;
    testingTypes = [
        { label: 'ID Testing', value: 'ID_TESTING' },
        { label: 'Confirmatory Testing', value: 'CONFIRMATORY_TESTING' }
    ];
    loadingProducts = false;
    loadingTesters = false;
    generating = false;
    error: string | null = null;

    ngOnInit(): void {
        // Get shipmentId from dialog config
        this.shipmentId = this.config.data?.shipmentId;
        this.batchNumber = this.config.data?.batchNumber || 'NA';

        if (!this.shipmentId) {
            this.error = 'No shipment ID provided';
            return;
        }

        // Load shipment products from backend
        this.loadShipmentProducts();
    }

    private loadShipmentProducts(): void {
        this.loadingProducts = true;
        this.error = null;

        this.http.get<{ data: { data: { products: ShipmentProduct[] } } }>(
            `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/test-request-form/data`
        ).subscribe({
            next: (response) => {
                this.shipmentProducts = response.data?.data?.products || [];
                if (!this.shipmentProducts.length) {
                    this.error = 'No products found in this shipment';
                }
                this.loadingProducts = false;
            },
            error: (err) => {
                console.error('Error loading shipment products:', err);
                this.error = err.error?.message || 'Failed to load products from shipment';
                this.loadingProducts = false;
            }
        });
    }

    async onProductSelected(): Promise<void> {
        if (!this.selectedProductId) {
            this.testerOrganizations = [];
            this.selectedTesterId = null;
            this.selectedTestingType = null;
            return;
        }

        // Find the selected product to get its batch number
        const selectedProduct = this.shipmentProducts.find(p => p.id === this.selectedProductId);
        if (selectedProduct) {
            this.batchNumber = this.batchNumber || 'N/A';
        }

        // Load TESTER organizations for the selected product
        this.loadTesterOrganizations();
    }

    private loadTesterOrganizations(): void {
        if (!this.selectedProductId) return;

        this.loadingTesters = true;
        this.error = null;

        this.http.get<{ data: TesterOrganization[] }>(
            `${APP_CONFIG.apiUrl}/products/${this.selectedProductId}/tester-organizations`
        ).subscribe({
            next: (response) => {
                this.testerOrganizations = response.data || [];
                if (!this.testerOrganizations.length) {
                    this.error = 'No testing laboratories found for this product';
                }
                this.loadingTesters = false;
            },
            error: (err) => {
                console.error('Error loading tester organizations:', err);
                this.error = err.error?.message || 'Failed to load testing laboratories';
                this.loadingTesters = false;
            }
        });
    }

    async generatePdf(): Promise<void> {
        if (!this.selectedProductId || !this.batchNumber || !this.selectedTesterId || !this.selectedTestingType) {
            this.error = 'Please fill in all required fields';
            return;
        }

        this.generating = true;
        this.error = null;

        try {
            await this.shipmentService.generateTestRequestPdf(
                this.shipmentId,
                this.selectedProductId,
                this.batchNumber,
                this.selectedTesterId,
                this.selectedTestingType,
            );
            this.ref.close(true);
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

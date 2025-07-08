import { Component, Input, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { WarehouseDetailsResponseDto, WarehouseProductManagementResponseDto } from '@qc/shared';
import { forkJoin } from 'rxjs';

@Component({
    selector: 'app-warehouse-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="warehouse-tab">
            <div *ngIf="loading()" class="flex justify-center p-4">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>

            <div *ngIf="!loading()" class="space-y-6">
                <div *ngIf="warehouseDetails().length > 0" class="bg-white rounded-lg shadow">
                    <div class="px-6 py-4 border-b border-gray-200">
                        <h3 class="text-lg font-medium text-gray-900">Warehouse Details</h3>
                    </div>
                    <div class="p-6">
                        <div class="grid grid-cols-1 gap-6">
                            <div
                                *ngFor="let warehouse of warehouseDetails()"
                                class="border border-gray-200 rounded-lg p-4"
                            >
                                <div class="grid grid-cols-2 gap-4">
                                    <div>
                                        <label class=" font-medium text-gray-700">Warehouse Name</label>
                                        <p class="mt-1  text-gray-900">{{ warehouse.warehouseName || 'N/A' }}</p>
                                    </div>
                                    <div>
                                        <label class=" font-medium text-gray-700">Address</label>
                                        <p class="mt-1  text-gray-900">{{ warehouse.warehouseAddress || 'N/A' }}</p>
                                    </div>
                                    <div>
                                        <label class=" font-medium text-gray-700">Website</label>
                                        <p class="mt-1  text-gray-900">{{ warehouse.warehouseWebsite || 'N/A' }}</p>
                                    </div>
                                    <div>
                                        <label class=" font-medium text-gray-700">Temperature Range</label>
                                        <p class="mt-1  text-gray-900">{{ warehouse.temperatureRange || 'N/A' }}</p>
                                    </div>
                                    <div>
                                        <label class=" font-medium text-gray-700">Temperature Controlled</label>
                                        <p class="mt-1  text-gray-900">
                                            {{ warehouse.temperatureControlled ? 'Yes' : 'No' }}
                                        </p>
                                    </div>
                                    <div>
                                        <label class=" font-medium text-gray-700">GMP Certified</label>
                                        <p class="mt-1  text-gray-900">{{ warehouse.gmpCertified ? 'Yes' : 'No' }}</p>
                                    </div>
                                    <div *ngIf="warehouse.gmpCertificationNumber">
                                        <label class=" font-medium text-gray-700">GMP Certification Number</label>
                                        <p class="mt-1  text-gray-900">{{ warehouse.gmpCertificationNumber }}</p>
                                    </div>
                                    <div>
                                        <label class=" font-medium text-gray-700">GDP Certified</label>
                                        <p class="mt-1  text-gray-900">{{ warehouse.gdpCertified ? 'Yes' : 'No' }}</p>
                                    </div>
                                    <div *ngIf="warehouse.gdpCertificationNumber">
                                        <label class=" font-medium text-gray-700">GDP Certification Number</label>
                                        <p class="mt-1  text-gray-900">{{ warehouse.gdpCertificationNumber }}</p>
                                    </div>
                                </div>
                                <div *ngIf="warehouse.specialHandlingRequirements" class="mt-4">
                                    <label class=" font-medium text-gray-700">Special Handling Requirements</label>
                                    <p class="mt-1  text-gray-900">{{ warehouse.specialHandlingRequirements }}</p>
                                </div>
                                <div *ngIf="warehouse.notes" class="mt-4">
                                    <label class=" font-medium text-gray-700">Notes</label>
                                    <p class="mt-1  text-gray-900">{{ warehouse.notes }}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div *ngIf="warehouseProductManagement().length > 0" class="bg-white rounded-lg shadow">
                    <div class="px-6 py-4 border-b border-gray-200">
                        <h3 class="text-lg font-medium text-gray-900">Warehouse Product Management</h3>
                    </div>
                    <div class="p-6">
                        <div class="space-y-6">
                            <div *ngFor="let management of warehouseProductManagement()" class="border rounded-lg p-4">
                                <div class="grid grid-cols-2 gap-4">
                                    <div>
                                        <label class=" font-medium text-gray-700">Status Control Primary</label>
                                        <p class="mt-1  text-gray-900">
                                            {{ management.statusControlPrimary || 'N/A' }}
                                        </p>
                                    </div>
                                    <div>
                                        <label class=" font-medium text-gray-700">WMS System Name</label>
                                        <p class="mt-1  text-gray-900">{{ management.wmsSystemName || 'N/A' }}</p>
                                    </div>
                                    <div>
                                        <label class=" font-medium text-gray-700">Placard Control Reference</label>
                                        <p class="mt-1  text-gray-900">{{ management.placardControlRef || 'N/A' }}</p>
                                    </div>
                                    <div>
                                        <label class=" font-medium text-gray-700">Product Tracking Unit</label>
                                        <p class="mt-1  text-gray-900">{{ management.productTrackingUnit || 'N/A' }}</p>
                                    </div>
                                </div>

                                <div class="mt-4">
                                    <label class=" font-medium text-gray-700">Storage Capabilities</label>
                                    <div class="mt-2 grid grid-cols-2 gap-2">
                                        <div *ngIf="management.storageAmbient15_30C" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="">Ambient 15-30°C</span>
                                        </div>
                                        <div *ngIf="management.storageAmbient15_25C" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="">Ambient 15-25°C</span>
                                        </div>
                                        <div *ngIf="management.storageColdChain2_8C" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="">Cold Chain 2-8°C</span>
                                        </div>
                                        <div *ngIf="management.storageAerosolCage" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="">Aerosol Cage</span>
                                        </div>
                                        <div *ngIf="management.storageControlledDrugCage" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="">Controlled Drug Cage</span>
                                        </div>
                                    </div>
                                </div>

                                <div class="mt-4">
                                    <label class=" font-medium text-gray-700">Features</label>
                                    <div class="mt-2 grid grid-cols-2 gap-2">
                                        <div *ngIf="management.hasQuarantineArea" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="">Quarantine Area</span>
                                        </div>
                                        <div *ngIf="management.hasColdStorage" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="">Cold Storage</span>
                                        </div>
                                        <div *ngIf="management.hasHumidityControl" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="">Humidity Control</span>
                                        </div>
                                        <div *ngIf="management.inventoryOnZenQms" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="">Inventory on ZenQMS</span>
                                        </div>
                                        <div *ngIf="management.wmsScreenshotOnReceipt" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="">WMS Screenshot on Receipt</span>
                                        </div>
                                        <div *ngIf="management.wmsScreenshotOnDisposition" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="">WMS Screenshot on Disposition</span>
                                        </div>
                                    </div>
                                </div>

                                <div *ngIf="management.newProductSetupProcess" class="mt-4">
                                    <label class=" font-medium text-gray-700">New Product Setup Process</label>
                                    <p class="mt-1  text-gray-900">{{ management.newProductSetupProcess }}</p>
                                </div>

                                <div *ngIf="management.storageOtherDesc" class="mt-4">
                                    <label class=" font-medium text-gray-700">Other Storage Description</label>
                                    <p class="mt-1  text-gray-900">{{ management.storageOtherDesc }}</p>
                                </div>

                                <div *ngIf="management.notes" class="mt-4">
                                    <label class=" font-medium text-gray-700">Notes</label>
                                    <p class="mt-1  text-gray-900">{{ management.notes }}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div
                    *ngIf="warehouseDetails().length === 0 && warehouseProductManagement().length === 0"
                    class="text-center py-8"
                >
                    <p class="text-gray-500">No warehouse information available</p>
                </div>
            </div>
        </div>
    `,
})
export class WarehouseTabComponent implements OnInit {
    @Input() clientRecordId!: string;

    private clientRecordsService = inject(ClientRecordsService);

    loading = signal(false);
    warehouseDetails = signal<WarehouseDetailsResponseDto[]>([]);
    warehouseProductManagement = signal<WarehouseProductManagementResponseDto[]>([]);

    ngOnInit() {
        this.loadWarehouseData();
    }

    loadWarehouseData() {
        this.loading.set(true);

        forkJoin({
            details: this.clientRecordsService.getWarehouseDetails(this.clientRecordId),
            management: this.clientRecordsService.getWarehouseProductManagement(this.clientRecordId),
        }).subscribe({
            next: (data) => {
                // Check if data is actually an array
                if (!Array.isArray(data.details)) {
                    this.warehouseDetails.set([]);
                } else {
                    this.warehouseDetails.set(data.details);
                }

                if (!Array.isArray(data.management)) {
                    this.warehouseProductManagement.set([]);
                } else {
                    this.warehouseProductManagement.set(data.management);
                }

                this.loading.set(false);
            },
            error: (error) => {
                console.error('Error loading warehouse data:', error);
                this.loading.set(false);
            },
        });
    }
}

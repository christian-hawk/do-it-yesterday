import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ShippingProcessConfigResponseDto } from '@qc/shared';

@Component({
    selector: 'qc-shipping-process-config',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div *ngIf="config" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Shipping Process Configuration</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-sm mb-1">Direction</label>
                        <div class="text-gray-900">{{ config.direction || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">Controlled Temperature Shipping</label>
                        <div class="text-gray-900">{{ config.controlledTempShippingUsed ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">Container/Vehicle Type</label>
                        <div class="text-gray-900">{{ config.containerOrVehicleType || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">Temperature Data Loggers Used</label>
                        <div class="text-gray-900">{{ config.tempDataLoggersUsed ? 'Yes' : 'No' }}</div>
                    </div>
                    <div *ngIf="config.tempDataLoggersUsed">
                        <label class="block text-sm mb-1">Logger Type</label>
                        <div class="text-gray-900">{{ config.loggerType || 'Not specified' }}</div>
                    </div>
                    <div *ngIf="config.tempDataLoggersUsed">
                        <label class="block text-sm mb-1">Logger Location</label>
                        <div class="text-gray-900">{{ config.loggerLocation || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">Heated Service Required</label>
                        <div class="text-gray-900">{{ config.heatedServiceRequired ? 'Yes' : 'No' }}</div>
                    </div>
                    <div *ngIf="config.heatedServiceRequired">
                        <label class="block text-sm mb-1">Heated Service Date Range</label>
                        <div class="text-gray-900">{{ config.heatedServiceDateRange || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">Protect From Freezing Required</label>
                        <div class="text-gray-900">{{ config.protectFromFreezingRequired ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">Transportation Provider</label>
                        <div class="text-gray-900">{{ config.transportationProviderName || 'Not specified' }}</div>
                    </div>
                </div>

                <div *ngIf="config.notes" class="mt-6">
                    <label class="block text-sm mb-1">Notes</label>
                    <div class="text-gray-900 bg-gray-50 p-3 rounded border">{{ config.notes }}</div>
                </div>
            </div>
        </div>
    `,
})
export class ShippingProcessConfigComponent {
    @Input() config!: ShippingProcessConfigResponseDto | null;
}

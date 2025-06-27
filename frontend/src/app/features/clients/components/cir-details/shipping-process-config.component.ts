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
                        <label class="block text-sm font-medium text-gray-700 mb-1">Shipping Direction</label>
                        <div class="text-sm text-gray-900">{{ config.shippingDirection }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Shipping Couriers</label>
                        <div class="text-sm text-gray-900">{{ config.shippingCouriers || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Shipment Notification Email</label>
                        <div class="text-sm text-gray-900">{{ config.shipmentNotificationEmail || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Advance Notification Requirements</label>
                        <div class="text-sm text-gray-900">{{ config.advanceNotificationReq || 'Not specified' }}</div>
                    </div>
                </div>
                
                <div *ngIf="config.deliveryScheduleRestrictions" class="mt-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Delivery Schedule Restrictions</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.deliveryScheduleRestrictions }}</div>
                </div>
                
                <div *ngIf="config.specialHandlingInstructions" class="mt-4">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Special Handling Instructions</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.specialHandlingInstructions }}</div>
                </div>
                
                <div *ngIf="config.notes" class="mt-4">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.notes }}</div>
                </div>
            </div>
        </div>
    `
})
export class ShippingProcessConfigComponent {
    @Input() config!: ShippingProcessConfigResponseDto | null;
} 
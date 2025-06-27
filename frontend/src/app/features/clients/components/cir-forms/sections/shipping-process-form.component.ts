import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { DropdownModule } from 'primeng/dropdown';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

interface ShippingProcessConfig {
    warehouseDetailId: string;
    productId: string;
    direction: string;
    controlledTempShippingUsed: boolean;
    containerOrVehicleType: string;
    tempDataLoggersUsed: boolean;
    loggerType: string;
    loggerLocation: string;
    heatedServiceRequired: boolean;
    heatedServiceDateRange: string;
    protectFromFreezingRequired: boolean;
    transportationProviderName: string;
    logisticsContactId: string;
    notes: string;
}

@Component({
    selector: 'qc-shipping-process-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule,
        CheckboxModule,
        DropdownModule
    ],
    template: `
        <div class="space-y-6">
                    <form [formGroup]="form" class="space-y-6">
                        <!-- Basic Configuration -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Basic Configuration</h4>
                            
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Warehouse Detail
                                    </label>
                                    <input
                                        pInputText
                                        formControlName="warehouseDetailId"
                                        placeholder="Warehouse ID"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                    <div class="text-xs text-gray-500 mt-1">
                                        This will be linked to warehouse details
                                    </div>
                                </div>

                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Product
                                    </label>
                                    <input
                                        pInputText
                                        formControlName="productId"
                                        placeholder="Product ID"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                    <div class="text-xs text-gray-500 mt-1">
                                        This will be linked to products
                                    </div>
                                </div>

                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Direction
                                        <span class="text-red-500">*</span>
                                    </label>
                                    <p-dropdown
                                        formControlName="direction"
                                        [options]="directionOptions"
                                        optionLabel="label"
                                        optionValue="value"
                                        placeholder="Select direction"
                                        class="w-full"
                                        [disabled]="isReadOnly">
                                    </p-dropdown>
                                </div>
                            </div>
                        </div>

                        <!-- Temperature Control -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Temperature Control</h4>
                            
                            <div class="space-y-4">
                                <div class="flex items-start space-x-3">
                                    <p-checkbox
                                        formControlName="controlledTempShippingUsed"
                                        [binary]="true"
                                        inputId="controlledTempShippingUsed"
                                        [disabled]="isReadOnly">
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label for="controlledTempShippingUsed" class="block  font-medium text-gray-700 cursor-pointer">
                                            Controlled Temperature Shipping Used
                                        </label>
                                        <p class="text-xs text-gray-500 mt-1">
                                            Temperature-controlled shipping is required for this product
                                        </p>
                                    </div>
                                </div>

                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Container or Vehicle Type
                                    </label>
                                    <textarea
                                        pTextarea
                                        formControlName="containerOrVehicleType"
                                        placeholder="e.g., Topa Thermal, CSafe RKN, Credo Cubes"
                                        rows="2"
                                        class="w-full"
                                        [readonly]="isReadOnly">
                                    </textarea>
                                </div>
                            </div>
                        </div>

                        <!-- Data Loggers -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Temperature Data Loggers</h4>
                            
                            <div class="space-y-4">
                                <div class="flex items-start space-x-3">
                                    <p-checkbox
                                        formControlName="tempDataLoggersUsed"
                                        [binary]="true"
                                        inputId="tempDataLoggersUsed"
                                        [disabled]="isReadOnly">
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label for="tempDataLoggersUsed" class="block  font-medium text-gray-700 cursor-pointer">
                                            Temperature Data Loggers Used
                                        </label>
                                        <p class="text-xs text-gray-500 mt-1">
                                            Data loggers are used to monitor temperature during shipping
                                        </p>
                                    </div>
                                </div>

                                <div class="grid grid-cols-1 md:grid-cols-2 gap-6" *ngIf="form.get('tempDataLoggersUsed')?.value">
                                    <div class="form-field">
                                        <label class="block  font-medium text-gray-700 mb-1">
                                            Logger Type
                                        </label>
                                        <input
                                            pInputText
                                            formControlName="loggerType"
                                            placeholder="e.g., LIBERO CB, Sensitech"
                                            class="w-full"
                                            [readonly]="isReadOnly"
                                        />
                                    </div>

                                    <div class="form-field">
                                        <label class="block  font-medium text-gray-700 mb-1">
                                            Logger Location
                                        </label>
                                        <p-dropdown
                                            formControlName="loggerLocation"
                                            [options]="loggerLocationOptions"
                                            optionLabel="label"
                                            optionValue="value"
                                            placeholder="Select location"
                                            class="w-full"
                                            [disabled]="isReadOnly">
                                        </p-dropdown>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Special Services -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Special Services</h4>
                            
                            <div class="space-y-4">
                                <div class="flex items-start space-x-3">
                                    <p-checkbox
                                        formControlName="heatedServiceRequired"
                                        [binary]="true"
                                        inputId="heatedServiceRequired"
                                        [disabled]="isReadOnly">
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label for="heatedServiceRequired" class="block  font-medium text-gray-700 cursor-pointer">
                                            Heated Service Required
                                        </label>
                                        <p class="text-xs text-gray-500 mt-1">
                                            Heated service is required during cold months
                                        </p>
                                    </div>
                                </div>

                                <div class="form-field" *ngIf="form.get('heatedServiceRequired')?.value">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Heated Service Date Range
                                    </label>
                                    <input
                                        pInputText
                                        formControlName="heatedServiceDateRange"
                                        placeholder="e.g., November-March"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                </div>

                                <div class="flex items-start space-x-3">
                                    <p-checkbox
                                        formControlName="protectFromFreezingRequired"
                                        [binary]="true"
                                        inputId="protectFromFreezingRequired"
                                        [disabled]="isReadOnly">
                                    </p-checkbox>
                                    <div class="flex-1">
                                        <label for="protectFromFreezingRequired" class="block  font-medium text-gray-700 cursor-pointer">
                                            Protect from Freezing Required (Outbound)
                                        </label>
                                        <p class="text-xs text-gray-500 mt-1">
                                            Special protection from freezing is required for outbound shipments
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Transportation Provider -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Transportation Provider</h4>
                            
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Transportation Provider Name
                                    </label>
                                    <input
                                        pInputText
                                        formControlName="transportationProviderName"
                                        placeholder="e.g., DHL Global Forwarding, FedEx Custom Critical, ATS"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                </div>

                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Logistics Contact
                                    </label>
                                    <input
                                        pInputText
                                        formControlName="logisticsContactId"
                                        placeholder="Client logistics contact ID"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                    <div class="text-xs text-gray-500 mt-1">
                                        This will be linked to contacts when they are created
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Process Information -->
                        <div class="bg-green-50 border border-green-200 rounded-lg p-4">
                            <div class="flex items-start">
                                <div class="flex-shrink-0">
                                    <span class="material-symbols-outlined text-green-600">local_shipping</span>
                                </div>
                                <div class="ml-3">
                                    <h4 class=" font-medium text-green-800">Shipping Process Overview</h4>
                                    <div class="mt-2  text-green-700">
                                        <p>Shipping processes ensure product integrity and regulatory compliance during transport. Key considerations include:</p>
                                        <ul class="list-disc list-inside mt-2 space-y-1">
                                            <li>Temperature monitoring and control throughout transit</li>
                                            <li>Proper packaging and container selection</li>
                                            <li>Qualified transportation provider selection</li>
                                            <li>Documentation and chain of custody</li>
                                            <li>Emergency procedures and contingency planning</li>
                                            <li>Regulatory compliance for international shipments</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Shipping Requirements -->
                        <div class="border-t pt-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Common Shipping Requirements</h4>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div class="bg-blue-50 rounded-lg p-4">
                                    <h5 class="font-medium text-blue-800 mb-2">Cold Chain Products</h5>
                                    <ul class=" text-blue-700 space-y-1">
                                        <li>• Continuous temperature monitoring</li>
                                        <li>• Validated shipping containers</li>
                                        <li>• Pre-qualified transportation routes</li>
                                        <li>• Emergency response procedures</li>
                                        <li>• Temperature excursion protocols</li>
                                    </ul>
                                </div>
                                
                                <div class="bg-gray-50 rounded-lg p-4">
                                    <h5 class="font-medium text-gray-800 mb-2">Ambient Products</h5>
                                    <ul class=" text-gray-700 space-y-1">
                                        <li>• Standard packaging requirements</li>
                                        <li>• Tracking and traceability</li>
                                        <li>• Damage prevention measures</li>
                                        <li>• Delivery confirmation</li>
                                        <li>• Security considerations</li>
                                    </ul>
                                </div>
                            </div>
                        </div>

                        <!-- Notes -->
                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1">
                                Process Notes
                            </label>
                            <textarea
                                pTextarea
                                formControlName="notes"
                                placeholder="Additional notes about shipping process (e.g., 'Alternate providers, US-labelled product details', special requirements, or procedures)"
                                rows="4"
                                class="w-full"
                                [readonly]="isReadOnly">
                            </textarea>
                        </div>
                    </form>
        </div>
    `,
    styles: [`
        .form-field > * + * {
            margin-top: 0.25rem;
        }
        
        
    `]
})
export class ShippingProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.SHIPPING_PROCESS;

    directionOptions = [
        { label: 'Inbound', value: 'Inbound' },
        { label: 'Outbound', value: 'Outbound' }
    ];

    loggerLocationOptions = [
        { label: 'Internal', value: 'Internal' },
        { label: 'External', value: 'External' }
    ];

    createForm(): FormGroup {
        return this.fb.group({
            warehouseDetailId: [''],
            productId: [''],
            direction: [''],
            controlledTempShippingUsed: [false],
            containerOrVehicleType: [''],
            tempDataLoggersUsed: [false],
            loggerType: [''],
            loggerLocation: [''],
            heatedServiceRequired: [false],
            heatedServiceDateRange: [''],
            protectFromFreezingRequired: [false],
            transportationProviderName: [''],
            logisticsContactId: [''],
            notes: ['']
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 
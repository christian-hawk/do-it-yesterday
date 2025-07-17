import { Component, OnInit, Input, OnChanges, SimpleChanges, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormBuilder } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ProductFormComponent, ProductFormMode } from '../../../../../shared/components';
import { ContactSelectorComponent } from '../../../../../shared/components/entity-selection';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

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
        DropdownModule,
        ButtonModule,
        ContactSelectorComponent,
        ProductFormComponent,
    ],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <!-- Basic Configuration -->
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Basic Configuration</h4>

                    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div class="form-field">
                            <label class="block text-sm mb-1"> Warehouse Detail </label>
                            <div class="flex gap-2">
                                <p-dropdown
                                    formControlName="warehouseDetailId"
                                    [options]="warehouseOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    placeholder="Select warehouse"
                                    class="flex-1"
                                    [disabled]="isReadOnly || isLoadingWarehouses"
                                    [loading]="isLoadingWarehouses"
                                    (onChange)="onWarehouseSelected($event)"
                                >
                                </p-dropdown>
                                <p-button
                                    *ngIf="!isReadOnly && warehouseOptions.length === 0"
                                    type="button"
                                    icon="pi pi-plus"
                                    label="Create New"
                                    size="small"
                                    severity="success"
                                    [disabled]="!clientRecordId"
                                    (click)="createNewWarehouse()"
                                    class="whitespace-nowrap"
                                >
                                </p-button>
                            </div>
                            <div class="text-xs text-gray-500 mt-1">
                                <span *ngIf="!isLoadingWarehouses && warehouseOptions.length === 0">
                                    No warehouses found. Create a new warehouse to get started.
                                </span>
                                <span *ngIf="!isLoadingWarehouses && warehouseOptions.length > 0">
                                    Select from available warehouse details
                                </span>
                                <span *ngIf="isLoadingWarehouses"> Loading warehouses... </span>
                            </div>
                        </div>

                        <div class="form-field">
                            <qc-product-form
                                [mode]="ProductFormMode.SELECTOR"
                                label="Product"
                                [disabled]="isReadOnly"
                                [initialProduct]="getInitialProduct()"
                                (productSelected)="onProductSelected($event)"
                                (productCleared)="onProductCleared()"
                                (validationChange)="onProductValidationChange($event)"
                                #productSelector
                            ></qc-product-form>
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1">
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
                                [disabled]="isReadOnly"
                            >
                            </p-dropdown>
                        </div>
                    </div>
                </div>

                <!-- Temperature Control -->
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Temperature Control</h4>

                    <div class="space-y-4">
                        <div class="flex items-start space-x-3">
                            <p-checkbox
                                formControlName="controlledTempShippingUsed"
                                [binary]="true"
                                inputId="controlledTempShippingUsed"
                                [disabled]="isReadOnly"
                            >
                            </p-checkbox>
                            <div class="flex-1">
                                <label
                                    for="controlledTempShippingUsed"
                                    class="block  font-medium text-gray-700 cursor-pointer"
                                >
                                    Controlled Temperature Shipping Used
                                </label>
                                <p class="text-xs text-gray-500 mt-1">
                                    Temperature-controlled shipping is required for this product
                                </p>
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1"> Container or Vehicle Type </label>
                            <textarea
                                pTextarea
                                formControlName="containerOrVehicleType"
                                placeholder="e.g., Topa Thermal, CSafe RKN, Credo Cubes"
                                rows="2"
                                class="w-full"
                                [readonly]="isReadOnly"
                            >
                            </textarea>
                        </div>
                    </div>
                </div>

                <!-- Data Loggers -->
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Temperature Data Loggers</h4>

                    <div class="space-y-4">
                        <div class="flex items-start space-x-3">
                            <p-checkbox
                                formControlName="tempDataLoggersUsed"
                                [binary]="true"
                                inputId="tempDataLoggersUsed"
                                [disabled]="isReadOnly"
                            >
                            </p-checkbox>
                            <div class="flex-1">
                                <label
                                    for="tempDataLoggersUsed"
                                    class="block  font-medium text-gray-700 cursor-pointer"
                                >
                                    Temperature Data Loggers Used
                                </label>
                                <p class="text-xs text-gray-500 mt-1">
                                    Data loggers are used to monitor temperature during shipping
                                </p>
                            </div>
                        </div>

                        <div
                            class="grid grid-cols-1 md:grid-cols-2 gap-6"
                            *ngIf="form.get('tempDataLoggersUsed')?.value"
                        >
                            <div class="form-field">
                                <label class="block text-sm mb-1"> Logger Type </label>
                                <input
                                    pInputText
                                    formControlName="loggerType"
                                    placeholder="e.g., LIBERO CB, Sensitech"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>

                            <div class="form-field">
                                <label class="block text-sm mb-1"> Logger Location </label>
                                <p-dropdown
                                    formControlName="loggerLocation"
                                    [options]="loggerLocationOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    placeholder="Select location"
                                    class="w-full"
                                    [disabled]="isReadOnly"
                                >
                                </p-dropdown>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Heating Services -->
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Heating Services</h4>

                    <div class="space-y-4">
                        <div class="flex items-start space-x-3">
                            <p-checkbox
                                formControlName="heatedServiceRequired"
                                [binary]="true"
                                inputId="heatedServiceRequired"
                                [disabled]="isReadOnly"
                            >
                            </p-checkbox>
                            <div class="flex-1">
                                <label
                                    for="heatedServiceRequired"
                                    class="block  font-medium text-gray-700 cursor-pointer"
                                >
                                    Heated Service Required
                                </label>
                                <p class="text-xs text-gray-500 mt-1">Heated service is required for this product</p>
                            </div>
                        </div>

                        <div class="form-field" *ngIf="form.get('heatedServiceRequired')?.value">
                            <label class="block text-sm mb-1"> Heated Service Date Range </label>
                            <input
                                pInputText
                                formControlName="heatedServiceDateRange"
                                placeholder="e.g., October 15 - April 15"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div class="flex items-start space-x-3">
                            <p-checkbox
                                formControlName="protectFromFreezingRequired"
                                [binary]="true"
                                inputId="protectFromFreezingRequired"
                                [disabled]="isReadOnly"
                            >
                            </p-checkbox>
                            <div class="flex-1">
                                <label
                                    for="protectFromFreezingRequired"
                                    class="block  font-medium text-gray-700 cursor-pointer"
                                >
                                    Protect from Freezing Required
                                </label>
                                <p class="text-xs text-gray-500 mt-1">
                                    Product must be protected from freezing during transport
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Transportation Provider -->
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Transportation Provider</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div class="form-field">
                            <label class="block text-sm mb-1"> Provider Name </label>
                            <input
                                pInputText
                                formControlName="transportationProviderName"
                                placeholder="e.g., DHL Global Forwarding, FedEx Custom Critical, ATS"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <qc-contact-selector
                            label="Logistics Contact"
                            [showCreateButton]="true"
                            [disabled]="isReadOnly"
                            [initialValue]="getInitialLogisticsContact()"
                            (contactSelected)="onLogisticsContactSelected($event)"
                            (contactCleared)="onLogisticsContactCleared()"
                            (validationChange)="onLogisticsContactValidationChange($event)"
                            #logisticsContactSelector
                        />
                    </div>
                </div>

                <!-- Notes -->
                <div class="form-field">
                    <label class="block text-sm mb-1"> Process Notes </label>
                    <textarea
                        pTextarea
                        formControlName="notes"
                        placeholder="Additional notes about shipping process (e.g., 'Alternate providers, US-labelled product details', special requirements, or procedures)"
                        rows="4"
                        class="w-full"
                        [readonly]="isReadOnly"
                    >
                    </textarea>
                </div>
            </form>
        </div>
    `,
})
export class ShippingProcessFormComponent extends BaseFormComponent implements OnInit {
    @Input() clientRecordId: string | null = null;
    readonly ProductFormMode = ProductFormMode;

    @ViewChild('productSelector') productSelector!: ProductFormComponent;
    @ViewChild('logisticsContactSelector') logisticsContactSelector!: ContactSelectorComponent;

    sectionId = FormSectionType.SHIPPING_PROCESS;

    protected override destroy$ = new Subject<void>();
    warehouseOptions: any[] = [];
    isLoadingWarehouses = false;

    private cachedInitialLogisticsContact: any = null;
    private cachedInitialProduct: any = null;
    private lastInitialDataHash: string = '';

    directionOptions = [
        { label: 'Inbound', value: 'Inbound' },
        { label: 'Outbound', value: 'Outbound' },
    ];

    loggerLocationOptions = [
        { label: 'Internal', value: 'Internal' },
        { label: 'External', value: 'External' },
    ];

    constructor(
        protected override fb: FormBuilder,
        private clientRecordsService: ClientRecordsService,
    ) {
        super(fb);
    }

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
            notes: [''],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
        this.loadWarehouseOptions();
    }

    override ngOnChanges(changes: SimpleChanges): void {
        super.ngOnChanges(changes);
        if (changes['clientRecordId'] && !changes['clientRecordId'].firstChange) {
            this.loadWarehouseOptions();
        }
    }

    private loadWarehouseOptions(): void {
        if (!this.clientRecordId) {
            console.log('No client record ID provided, cannot load warehouses');
            return;
        }

        this.isLoadingWarehouses = true;

        this.clientRecordsService
            .getWarehouseDetails(this.clientRecordId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (warehouses) => {
                    console.log('Loaded warehouses:', warehouses);
                    this.warehouseOptions = warehouses.map((warehouse) => ({
                        label: warehouse.warehouseName || `Warehouse ${warehouse.id}`,
                        value: warehouse.id,
                    }));
                    this.isLoadingWarehouses = false;
                },
                error: (error) => {
                    console.error('Error loading warehouses:', error);
                    this.warehouseOptions = [];
                    this.isLoadingWarehouses = false;
                },
            });
    }

    onWarehouseSelected(event: any): void {
        console.log('Warehouse selected:', event.value);
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    createNewWarehouse(): void {
        if (!this.clientRecordId) {
            console.error('Cannot create warehouse: no client record ID');
            return;
        }

        // TODO: Open warehouse creation dialog or navigate to warehouse form
        console.log('Creating new warehouse for client:', this.clientRecordId);

        // For now, just show an alert - you can implement a proper dialog later
        alert(
            'Warehouse creation functionality will be implemented here. For now, please use the Warehouse Details section to create a new warehouse.',
        );
    }

    reloadWarehouseOptions(): void {
        console.log('Reloading warehouse options...');
        this.loadWarehouseOptions();
    }

    getInitialLogisticsContact(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialLogisticsContact;
    }

    private refreshCachedValues(): void {
        this.cachedInitialLogisticsContact = this.buildInitialLogisticsContact();
        this.cachedInitialProduct = this.buildInitialProduct();
    }

    private getInitialDataHash(): string {
        if (!this.initialData) return '';
        return JSON.stringify({
            logisticsContactId: this.initialData.logisticsContactId,
            productId: this.initialData.productId,
        });
    }

    private buildInitialLogisticsContact(): any {
        if (this.initialData && this.initialData.logisticsContactId) {
            return { id: this.initialData.logisticsContactId };
        }
        return null;
    }

    onLogisticsContactSelected(contact: any): void {
        this.form.patchValue({
            logisticsContactId: contact.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onLogisticsContactCleared(): void {
        this.form.patchValue({
            logisticsContactId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    getInitialProduct(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialProduct;
    }

    private buildInitialProduct(): any {
        if (this.initialData && this.initialData.productId) {
            return { id: this.initialData.productId };
        }
        return null;
    }

    onProductSelected(product: any): void {
        this.form.patchValue({
            productId: product.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onProductCleared(): void {
        this.form.patchValue({
            productId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onProductValidationChange(isValid: boolean): void {
        // Product is not required in this form, but we track validation state for potential future use
        this.validationChange.emit(this.isValid);
    }

    onLogisticsContactValidationChange(isValid: boolean): void {
        // Logistics contact is not required in this form, but we track validation state for potential future use
        this.validationChange.emit(this.isValid);
    }
}

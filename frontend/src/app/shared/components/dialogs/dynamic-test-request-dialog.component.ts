import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ShipmentService } from '@/app/core/services/shipment.service';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { CalendarModule } from 'primeng/calendar';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { APP_CONFIG } from '@environments/environment';

export interface TemplateField {
    name: string;
    label: string;
    type: 'text' | 'textarea' | 'dropdown' | 'date' | 'number';
    required: boolean;
    readonly?: boolean;
    source?: string;
    options?: Array<{ label: string; value: string }>;
    description?: string;
}

export interface TemplateConfig {
    templateId: string;
    templateName: string;
    version: string;
    fields: TemplateField[];
}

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

export interface ClientContact {
    id: string;
    fullName: string;
    companyName?: string;
    email?: string;
    phone?: string;
    phoneExt?: string;
    address?: string;
    city?: string;
    provState?: string;
    postalCode?: string;
    country?: string;
}

@Component({
    selector: 'app-dynamic-test-request-dialog',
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
            <div *ngIf="loadingConfig" class="text-center py-8">
                <i class="pi pi-spin pi-spinner text-3xl text-blue-500"></i>
                <p class="mt-2 text-gray-600">Loading template configuration...</p>
            </div>

            <div *ngIf="!loadingConfig && templateConfig" class="space-y-4">
                <div class="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                    <div class="flex items-center gap-2">
                        <i class="pi pi-info-circle text-blue-600"></i>
                        <div>
                            <div class="font-semibold text-blue-900">{{ templateConfig.templateName }}</div>
                            <div class="text-sm text-blue-700">Version {{ templateConfig.version }}</div>
                            <div class="text-xs text-blue-600">Fields: {{ templateConfig.fields.length || 0 }}</div>
                        </div>
                    </div>
                </div>

                <form [formGroup]="form" class="space-y-4 max-h-[60vh] overflow-y-auto pr-2" *ngIf="form">
                    <div *ngFor="let field of templateConfig.fields" class="form-field">
                        <!-- Text Input -->
                        <div *ngIf="field.type === 'text'">
                            <label class="block mb-2 font-medium text-gray-700">
                                {{ field.label }}
                                <span *ngIf="field.required" class="text-red-500">*</span>
                            </label>
                            <input
                                pInputText
                                [formControlName]="field.name"
                                [placeholder]="field.description || ''"
                                [readonly]="field.readonly"
                                class="w-full"
                                [ngClass]="{ 'bg-gray-100': field.readonly }"
                            />
                            <small *ngIf="field.description && !field.readonly" class="text-gray-500">
                                {{ field.description }}
                            </small>
                        </div>

                        <!-- Textarea -->
                        <div *ngIf="field.type === 'textarea'">
                            <label class="block mb-2 font-medium text-gray-700">
                                {{ field.label }}
                                <span *ngIf="field.required" class="text-red-500">*</span>
                            </label>
                            <textarea
                                pInputTextarea
                                [formControlName]="field.name"
                                [placeholder]="field.description || ''"
                                rows="4"
                                class="w-full"
                            ></textarea>
                            <small *ngIf="field.description" class="text-gray-500">
                                {{ field.description }}
                            </small>
                        </div>

                        <!-- Dropdown -->
                        <div *ngIf="field.type === 'dropdown'">
                            <label class="block mb-2 font-medium text-gray-700">
                                {{ field.label }}
                                <span *ngIf="field.required" class="text-red-500">*</span>
                            </label>
                            <p-dropdown
                                [formControlName]="field.name"
                                [options]="getDropdownOptions(field)"
                                [optionLabel]="getDropdownOptionLabel(field)"
                                [optionValue]="getDropdownOptionValue(field)"
                                [placeholder]="'Select ' + field.label"
                                styleClass="w-full"
                                [filter]="true"
                                [loading]="isLoadingDropdown(field)"
                                [appendTo]="'body'"
                                (onChange)="onDropdownChange(field, $event)"
                            >
                                <ng-template *ngIf="field.source === 'products'" pTemplate="item" let-product>
                                    <div class="py-2">
                                        <div class="font-semibold">{{ product.productName }}</div>
                                        <div class="text-sm text-gray-600">Batch: {{ product.batchLotNumber || 'N/A' }}</div>
                                    </div>
                                </ng-template>
                                <ng-template *ngIf="field.source === 'tester-organizations'" pTemplate="item" let-tester>
                                    <div class="py-2">
                                        <div class="font-semibold">{{ tester.organizationName }}</div>
                                        <div class="text-sm text-gray-600">{{ tester.address }}</div>
                                        <div class="text-sm text-gray-500">{{ tester.country }}</div>
                                    </div>
                                </ng-template>
                                <ng-template *ngIf="field.source === 'client-contacts'" pTemplate="item" let-contact>
                                    <div class="py-2">
                                        <div class="font-semibold">{{ contact.fullName }}</div>
                                        <div class="text-sm text-gray-600">{{ contact.companyName }}</div>
                                        <div class="text-sm text-gray-500">{{ contact.positionTitle }}</div>
                                        <div class="text-xs text-gray-400">{{ contact.email }}</div>
                                        <div class="text-xs text-gray-400">{{ contact.phone }}</div>
                                    </div>
                                </ng-template>
                            </p-dropdown>
                            <small *ngIf="field.description" class="text-gray-500">
                                {{ field.description }}
                            </small>
                        </div>

                        <!-- Date -->
                        <div *ngIf="field.type === 'date'">
                            <label class="block mb-2 font-medium text-gray-700">
                                {{ field.label }}
                                <span *ngIf="field.required" class="text-red-500">*</span>
                            </label>
                            <p-calendar
                                [formControlName]="field.name"
                                [placeholder]="field.description || 'Select date'"
                                styleClass="w-full"
                                dateFormat="yy-mm-dd"
                            ></p-calendar>
                            <small *ngIf="field.description" class="text-gray-500">
                                {{ field.description }}
                            </small>
                        </div>

                        <!-- Number -->
                        <div *ngIf="field.type === 'number'">
                            <label class="block mb-2 font-medium text-gray-700">
                                {{ field.label }}
                                <span *ngIf="field.required" class="text-red-500">*</span>
                            </label>
                            <input
                                pInputText
                                type="number"
                                [formControlName]="field.name"
                                [placeholder]="field.description || ''"
                                class="w-full"
                            />
                            <small *ngIf="field.description" class="text-gray-500">
                                {{ field.description }}
                            </small>
                        </div>
                    </div>
                </form>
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
                [disabled]="!form.valid || generating"
                [loading]="generating"
            />
        </div>
    `,
})
export class DynamicTestRequestDialogComponent implements OnInit {
    private readonly shipmentService = inject(ShipmentService);
    private readonly http = inject(HttpClient);
    private readonly fb = inject(FormBuilder);
    private readonly config = inject(DynamicDialogConfig);
    private readonly ref = inject(DynamicDialogRef);

    shipmentId: string = '';
    batchNumber: string = '';
    form: FormGroup;
    templateConfig: TemplateConfig | null = null;
    loadingConfig = false;
    generating = false;
    error: string | null = null;

    constructor(private readonly formBuilder: FormBuilder) {
        this.form = this.formBuilder.group({});
    }

    // Dynamic data sources
    products: ShipmentProduct[] = [];
    testerOrganizations: TesterOrganization[] = [];
    clientContacts: ClientContact[] = [];
    loadingProducts = false;
    loadingTesters = false;
    loadingContacts = false;

    ngOnInit(): void {
        this.shipmentId = this.config.data?.shipmentId;
        this.batchNumber = this.config.data?.batchNumber;

        if (!this.shipmentId) {
            this.error = 'No shipment ID provided';
            return;
        }

        this.loadTemplateConfig();
    }

    private loadTemplateConfig(): void {
        this.loadingConfig = true;
        this.error = null;

        this.http
            .get<{ data: { data: any } }>(
                `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/test-request-template-config`
            )
            .subscribe({
                next: (response) => {
                    console.log('Template config response:', response);

                    // Handle both response structures
                    const configData = response.data?.data?.config || response?.data?.data || response;

                    if (!configData || !configData.fields) {
                        this.error = 'Invalid template configuration received';
                        this.loadingConfig = false;
                        return;
                    }

                    this.templateConfig = configData;
                    console.log('Template config loaded:', this.templateConfig);

                    this.buildForm();
                    this.loadDynamicData();
                    this.loadingConfig = false;
                },
                error: (err) => {
                    console.error('Error loading template config:', err);
                    this.error = err.error?.message || 'Failed to load template configuration';
                    this.loadingConfig = false;
                },
            });
    }

    private buildForm(): void {
        if (!this.templateConfig || !this.templateConfig.fields) {
            console.error('Template config or fields not available');
            return;
        }

        const formControls: any = {};

        this.templateConfig.fields.forEach((field) => {
            const validators = field.required ? [Validators.required] : [];
            formControls[field.name] = [{ value: '', disabled: field.readonly }, validators];
        });

        this.form = this.fb.group(formControls);
        console.log('Form built with controls:', Object.keys(formControls));
    }

    private loadDynamicData(): void {
        if (!this.templateConfig || !this.templateConfig.fields) return;

        // Load products if needed
        const hasProductField = this.templateConfig.fields.some((f) => f.source === 'products');
        if (hasProductField) {
            this.loadProducts();
        }

        // Load client contacts if needed
        const hasContactField = this.templateConfig.fields.some((f) => f.source === 'client-contacts');
        if (hasContactField) {
            this.loadClientContacts();
        }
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

                    // Validation: Check if any products are linked
                    if (this.products.length === 0) {
                        this.error = 'No products are linked to this shipment. Please link a product before generating a test request.';
                        return;
                    }

                    // Auto-select if only one product
                    if (this.products.length === 1 && this.form.get('productId')) {
                        this.form.patchValue({ productId: this.products[0].id });

                        // Trigger the change event to load tester organizations
                        const productField = this.templateConfig?.fields.find((f) => f.name === 'productId');
                        if (productField) {
                            this.onDropdownChange(productField, { value: this.products[0].id });
                        }
                    }
                },
                error: (err) => {
                    console.error('Error loading products:', err);
                    this.error = err.error?.message || 'Failed to load products';
                    this.loadingProducts = false;
                },
            });
    }

    private loadTesterOrganizations(productId: string): void {
        this.loadingTesters = true;

        this.http
            .get<{ data: TesterOrganization[] }>(
                `${APP_CONFIG.apiUrl}/products/${productId}/tester-organizations`
            )
            .subscribe({
                next: (response) => {
                    this.testerOrganizations = response.data || [];
                    this.loadingTesters = false;
                },
                error: (err) => {
                    console.error('Error loading tester organizations:', err);
                    this.error = err.error?.message || 'Failed to load testing laboratories';
                    this.loadingTesters = false;
                },
            });
    }

    private loadClientContacts(): void {
        this.loadingContacts = true;

        this.http
            .get<{ data: { data: ClientContact[] } }>(
                `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/client-contacts`
            )
            .subscribe({
                next: (response) => {
                    this.clientContacts = response.data?.data || [];
                    this.loadingContacts = false;
                },
                error: (err) => {
                    console.error('Error loading client contacts:', err);
                    this.error = err.error?.message || 'Failed to load client contacts';
                    this.loadingContacts = false;
                },
            });
    }

    getDropdownOptions(field: TemplateField): any[] {
        if (field.source === 'products') {
            return this.products;
        } else if (field.source === 'tester-organizations') {
            return this.testerOrganizations;
        } else if (field.source === 'client-contacts') {
            return this.clientContacts;
        } else if (field.options) {
            return field.options;
        }
        return [];
    }

    getDropdownOptionLabel(field: TemplateField): string {
        if (field.source === 'products') return 'productName';
        if (field.source === 'tester-organizations') return 'organizationName';
        if (field.source === 'client-contacts') {
            // For contacts, we'll use a custom display format in the template
            return 'fullName';
        }
        return 'label';
    }

    /**
     * Get formatted display label for contact (name + company)
     */
    getContactDisplayLabel(contact: any): string {
        if (!contact) return '';
        const name = contact.fullName || '';
        const company = contact.companyName ? ` (${contact.companyName})` : '';
        return `${name}${company}`;
    }

    getDropdownOptionValue(field: TemplateField): string {
        if (field.source === 'products') return 'id';
        if (field.source === 'tester-organizations') return 'id';
        if (field.source === 'client-contacts') return 'id';
        return 'value';
    }

    isLoadingDropdown(field: TemplateField): boolean {
        if (field.source === 'products') return this.loadingProducts;
        if (field.source === 'tester-organizations') return this.loadingTesters;
        if (field.source === 'client-contacts') return this.loadingContacts;
        return false;
    }

    onDropdownChange(field: TemplateField, event: any): void {
        // Handle product selection
        if (field.name === 'productId' && event.value) {
            // Auto-fill batch number if field exists
            const batchNumberField = this.templateConfig?.fields.find((f) => f.name === 'batchNumber');
            if (batchNumberField) {
                this.form.patchValue({ batchNumber: this.batchNumber })
            }

            // Load tester organizations for this product
            this.loadTesterOrganizations(event.value);
        }

        // Handle reporting contact selection
        if (field.name === 'reportingContactId' && event.value) {
            const contact = this.clientContacts.find((c) => c.id === event.value);
            if (contact) {
                this.form.patchValue({
                    reportingFullName: contact.fullName || '',
                    reportingCompanyName: contact.companyName || '',
                    reportingEmail: contact.email || '',
                    reportingPhone: contact.phone || '',
                    reportingAddress: contact.address || '',
                    reportingCity: contact.city || '',
                    reportingProvState: contact.provState || '',
                    reportingPostalCode: contact.postalCode || '',
                    reportingCountry: contact.country || '',
                });
            }
        }

        // Handle billing contact selection
        if (field.name === 'billingContactId' && event.value) {
            const contact = this.clientContacts.find((c) => c.id === event.value);
            if (contact) {
                this.form.patchValue({
                    billingFullName: contact.fullName || '',
                    billingCompanyName: contact.companyName || '',
                    billingEmail: contact.email || '',
                    billingPhone: contact.phone || '',
                    billingAddress: contact.address || '',
                    billingCity: contact.city || '',
                    billingProvState: contact.provState || '',
                    billingPostalCode: contact.postalCode || '',
                    billingCountry: contact.country || '',
                });
            }
        }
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

            await this.shipmentService.generateTestRequestPdfV2(this.shipmentId, productId, formData);
            this.ref.close(true);
        } catch (err: any) {
            console.error('Error generating PDF:', err);
            // Extract the error message from the error object
            this.error = err?.message || err?.error?.message || 'Failed to generate PDF. Please try again.';
        } finally {
            this.generating = false;
        }
    }

    closeDialog(): void {
        this.ref.close(false);
    }
}

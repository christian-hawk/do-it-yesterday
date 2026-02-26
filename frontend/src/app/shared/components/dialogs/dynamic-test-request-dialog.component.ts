import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { PdfViewerModule } from 'ng2-pdf-viewer';
import { firstValueFrom } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { AutoComplete } from 'primeng/autocomplete';
import { InputTextModule } from 'primeng/inputtext';
import { CalendarModule } from 'primeng/calendar';
import { Textarea } from 'primeng/inputtextarea';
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

interface ClientUserOption {
    userId: string;
    userEmail: string;
    userRole: string;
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
        FormsModule,
        ReactiveFormsModule,
        DialogModule,
        ButtonModule,
        DropdownModule,
        AutoCompleteModule,
        InputTextModule,
        CalendarModule,
        Textarea,
        PdfViewerModule,
    ],
    template: `
        <div class="space-y-4" style="min-width: 800px; max-width: 1200px;">
            <div *ngIf="loadingConfig" class="text-center py-8">
                <i class="pi pi-spin pi-spinner text-3xl text-blue-500"></i>
                <p class="mt-2 text-gray-600">Loading template configuration...</p>
            </div>

            <ng-container *ngIf="pdfPreviewUrl; else editState">
                <div style="height: 80vh; overflow: hidden; display: flex; flex-direction: column;">
                    <div class="border border-gray-200 rounded-lg overflow-hidden" style="flex: 1 1 auto; min-height: 0;">
                        <div style="height: 100%; overflow: auto;">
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
                        <div class="mb-3">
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
                                [multiple]="true"
                                [forceSelection]="false"
                                [dropdown]="true"
                                placeholder="Select one or more emails, or type to add"
                                [disabled]="loadingRecipientContacts || sendingEmail"
                                appendTo="body"
                            ></p-autoComplete>
                            <small class="text-red-500" *ngIf="recipientOptions.length === 0 && !loadingRecipientContacts">
                                No suggested contacts with email found for the selected testing laboratory. You can still type one or more email addresses.
                            </small>
                            <small class="text-red-500" *ngIf="recipientError">{{ recipientError }}</small>
                        </div>

                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Email message (optional)</label>
                            <textarea
                                pInputTextarea
                                class="w-full"
                                rows="3"
                                [formControl]="emailMessageControl"
                                placeholder="Add an optional message to include in the email"
                            ></textarea>
                        </div>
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
                            (onClick)="sendEmail()"
                            [loading]="sendingEmail"
                            [disabled]="sendingEmail"
                        />
                    </div>
                </div>
            </ng-container>

            <ng-template #editState>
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
                        <!-- Signature -->
                        <div *ngIf="field.name === 'signature'">
                            <label class="block mb-2 font-medium text-gray-700">
                                {{ field.label }}
                                <span *ngIf="field.required" class="text-red-500">*</span>
                            </label>
                            <p-dropdown
                                [formControlName]="field.name"
                                [options]="clientUsers"
                                optionLabel="userEmail"
                                optionValue="userId"
                                [placeholder]="'Select ' + field.label"
                                styleClass="w-full"
                                [filter]="true"
                                [loading]="loadingClientUsers"
                                [appendTo]="'body'"
                                [showClear]="true"
                            ></p-dropdown>
                            <small *ngIf="field.description" class="text-gray-500">
                                {{ field.description }}
                            </small>
                        </div>
                        <!-- Text Input -->
                        <div *ngIf="field.type === 'text' && field.name !== 'signature'">
                            <label class="block mb-2 font-medium text-gray-700">
                                {{ field.label }}
                                <span *ngIf="field.required" class="text-red-500">*</span>
                            </label>
                            <input
                                pInputText
                                [formControlName]="field.name"
                                [placeholder]="field.description || ''"
                                [readonly]="isFieldLocked(field)"
                                class="w-full"
                                [ngClass]="{ 'bg-gray-100': isFieldLocked(field) }"
                            />
                            <small *ngIf="field.description && !isFieldLocked(field)" class="text-gray-500">
                                {{ field.description }}
                            </small>
                        </div>

                        <!-- Textarea -->
                        <div *ngIf="field.type === 'textarea' && field.name !== 'signature'">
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
                        <div *ngIf="field.type === 'dropdown' && field.name !== 'signature'">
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
                        <div *ngIf="field.type === 'date' && field.name !== 'signature'">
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
                        <div *ngIf="field.type === 'number' && field.name !== 'signature'">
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
                </div>
            </ng-template>
        </div>
    `,
})
export class DynamicTestRequestDialogComponent implements OnInit, OnDestroy {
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
    finalizingDownload = false;
    sendingEmail = false;
    error: string | null = null;

    emailMessageControl = new FormControl<string>('');

    showEmailComposer = false;
    loadingRecipientContacts = false;
    recipientOptions: Array<{ label: string; value: string }> = [];
    recipientEmailOptions: string[] = [];
    filteredRecipientEmails: string[] = [];
    selectedRecipientEmails: string[] = [];
    recipientError: string | null = null;
    private recipientQuery: string = '';

    @ViewChild('recipientsAuto') recipientsAuto?: AutoComplete;

    pdfBlob: Blob | null = null;
    pdfPreviewUrl: string | null = null;
    private previewObjectUrl: string | null = null;

    constructor(private readonly formBuilder: FormBuilder) {
        this.form = this.formBuilder.group({});
    }

    private isMeaningfulValue(value: any): boolean {
        if (value === null || value === undefined) return false;
        const normalized = String(value).trim().toUpperCase();
        return normalized.length > 0 && normalized !== 'N/A' && normalized !== 'NA';
    }

    private isConditionalSystemFieldName(fieldName: string): boolean {
        return fieldName === 'batchNumber' || fieldName === 'lotNumber';
    }

    isFieldLocked(field: TemplateField): boolean {
        if (this.isConditionalSystemFieldName(field.name)) {
            const ctrl = this.form?.get(field.name);
            return this.isMeaningfulValue(ctrl?.value) && !ctrl?.dirty;
        }
        return !!field.readonly;
    }

    private applySystemFieldLocks(): void {
        if (!this.form) return;

        ['batchNumber', 'lotNumber'].forEach((name) => {
            const ctrl = this.form.get(name);
            if (!ctrl) return;
            const shouldLock = this.isMeaningfulValue(ctrl.value) && !ctrl.dirty;
            if (shouldLock) {
                ctrl.disable({ emitEvent: false });
            } else {
                ctrl.enable({ emitEvent: false });
            }
        });
    }

    // Dynamic data sources
    products: ShipmentProduct[] = [];
    testerOrganizations: TesterOrganization[] = [];
    clientContacts: ClientContact[] = [];
    clientUsers: ClientUserOption[] = [];
    loadingClientUsers = false;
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

    ngOnDestroy(): void {
        this.cleanupPreviewUrl();
    }

    private cleanupPreviewUrl(): void {
        if (this.previewObjectUrl) {
            globalThis.URL.revokeObjectURL(this.previewObjectUrl);
            this.previewObjectUrl = null;
        }
        this.pdfPreviewUrl = null;
    }

    private setPreviewFromBlob(blob: Blob): void {
        this.cleanupPreviewUrl();
        this.pdfBlob = blob;
        this.previewObjectUrl = globalThis.URL.createObjectURL(blob);
        this.pdfPreviewUrl = this.previewObjectUrl;
    }

    private buildFormDataForRequest(): { productId: string; data: Record<string, any> } {
        const raw = this.form.getRawValue();
        const productId = raw?.productId;
        if (!productId) {
            throw new Error('Please select a product');
        }

        Object.keys(raw).forEach((key) => {
            if (raw[key] instanceof Date) {
                raw[key] = raw[key].toISOString().split('T')[0];
            }
        });

        return { productId, data: raw };
    }

    async finalizeAndDownloadPdf(): Promise<void> {
        this.finalizingDownload = true;
        this.error = null;

        try {
            const { productId, data } = this.buildFormDataForRequest();
            const response = await firstValueFrom(
                this.http.post(
                    `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/products/${productId}/test-request-form/download`,
                    data,
                    { responseType: 'blob', withCredentials: true },
                ),
            );

            if (!response) {
                throw new Error('No PDF returned from server');
            }

            const blob = new Blob([response], { type: 'application/pdf' });
            const url = globalThis.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `test-request-${productId}-${new Date().toISOString().split('T')[0]}.pdf`;
            link.click();
            globalThis.URL.revokeObjectURL(url);

            setTimeout(() => {
                this.cleanupPreviewUrl();
                this.ref.close(true);
            }, 100);
        } catch (err: any) {
            console.error('Error finalizing test request PDF for download:', err);
            this.error = await this.extractErrorMessage(err, 'Failed to finalize PDF for download. Please try again.');
        } finally {
            this.finalizingDownload = false;
        }
    }

    async sendEmail(): Promise<void> {
        this.error = null;

        this.commitRecipientEmailsFromInput();

        this.onRecipientsModelChange(this.selectedRecipientEmails);
        if (this.recipientError) {
            this.error = this.recipientError;
            return;
        }

        if (!Array.isArray(this.selectedRecipientEmails) || this.selectedRecipientEmails.length === 0) {
            this.error = 'Please select at least one recipient.';
            return;
        }

        this.sendingEmail = true;

        try {
            const { productId, data } = this.buildFormDataForRequest();
            await firstValueFrom(
                this.http.post(
                    `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/products/${productId}/test-request-form/email`,
                    {
                        ...data,
                        receiverEmails: this.selectedRecipientEmails,
                        messageBody: this.emailMessageControl.value || '',
                    },
                    { withCredentials: true },
                ),
            );

            setTimeout(() => {
                this.cleanupPreviewUrl();
                this.ref.close(true);
            }, 100);
        } catch (err: any) {
            console.error('Error finalizing test request PDF for email:', err);
            this.error = await this.extractErrorMessage(err, 'Failed to send PDF via email. Please try again.');
        } finally {
            this.sendingEmail = false;
        }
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

                    if (!configData?.fields) {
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
                error: async (err) => {
                    console.error('Error loading template config:', err);
                    this.error = await this.extractErrorMessage(err, 'Failed to load template configuration. Please try again.');
                    this.loadingConfig = false;
                },
            });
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

    private loadRecipientContactsForTesterOrganization(testerOrganizationId: string): void {
        this.loadingRecipientContacts = true;
        this.recipientOptions = [];
        this.selectedRecipientEmails = [];
        this.recipientEmailOptions = [];
        this.filteredRecipientEmails = [];
        this.recipientError = null;

        this.http
            .get<{ data: any[] }>(`${APP_CONFIG.apiUrl}/organizations/${testerOrganizationId}/contacts/all`, { withCredentials: true })
            .subscribe({
                next: (contacts) => {
                    const options = (Array.isArray(contacts.data) ? contacts.data : [])
                        .filter((c: any) => !!c?.email)
                        .map((c: any) => ({
                            label: `${c.fullName || c.email}${c.email ? ` (${c.email})` : ''}`,
                            value: c.email,
                        }));

                    // De-duplicate by email
                    const seen = new Set<string>();
                    this.recipientOptions = options.filter((o) => {
                        if (seen.has(o.value)) return false;
                        seen.add(o.value);
                        return true;
                    });

                    this.recipientEmailOptions = this.recipientOptions.map((o) => o.value);
                    this.filteredRecipientEmails = [...this.recipientEmailOptions];

                    this.loadingRecipientContacts = false;
                },
                error: async (err) => {
                    console.error('Error loading tester organization contacts:', err);
                    this.error = await this.extractErrorMessage(err, 'Failed to load recipients for the selected testing laboratory.');
                    this.loadingRecipientContacts = false;
                },
            });
    }

    private buildForm(): void {
        if (!this.templateConfig?.fields) {
            console.error('Template config or fields not available');
            return;
        }

        const formControls: any = {};

        this.templateConfig.fields.forEach((field) => {
            const validators = field.required ? [Validators.required] : [];
            const isConditionalSystemField = field.name === 'batchNumber' || field.name === 'lotNumber';
            formControls[field.name] = [{ value: '', disabled: !!field.readonly && !isConditionalSystemField }, validators];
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

        const hasSignatureField = this.templateConfig.fields.some((f) => f.name === 'signature');
        if (hasSignatureField) {
            this.loadClientUsers();
        }
    }

    private loadClientUsers(): void {
        this.loadingClientUsers = true;

        this.http
            .get<{ data: { data: ClientUserOption[] } }>(`${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/client-users`, {
                withCredentials: true,
            })
            .subscribe({
                next: (res) => {
                    this.clientUsers = Array.isArray(res?.data?.data) ? res.data?.data : [];
                    this.loadingClientUsers = false;
                },
                error: (err) => {
                    console.error('Error loading client users:', err);
                    this.loadingClientUsers = false;
                },
            });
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
                error: async (err) => {
                    console.error('Error loading products:', err);
                    this.error = await this.extractErrorMessage(err, 'Failed to load products. Please try again.');
                    this.loadingProducts = false;
                },
            });
    }

    private loadTesterOrganizations(productId: string): void {
        this.loadingTesters = true;

        this.http
            .get<{ data: TesterOrganization[] }>(
                `${APP_CONFIG.apiUrl}/products/${productId}/tester-organizations`,
                { withCredentials: true },
            )
            .subscribe({
                next: (response) => {
                    this.testerOrganizations = response.data || [];
                    this.loadingTesters = false;
                },
                error: async (err) => {
                    console.error('Error loading tester organizations:', err);
                    this.error = await this.extractErrorMessage(err, 'Failed to load testing laboratories. Please try again.');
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
                error: async (err) => {
                    console.error('Error loading client contacts:', err);
                    this.error = await this.extractErrorMessage(err, 'Failed to load client contacts. Please try again.');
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
        } else if (field.name === 'signature') {
            return this.clientUsers;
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
        if (field.name === 'signature') return 'userEmail';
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
        if (field.name === 'signature') return 'userId';
        return 'value';
    }

    isLoadingDropdown(field: TemplateField): boolean {
        if (field.source === 'products') return this.loadingProducts;
        if (field.source === 'tester-organizations') return this.loadingTesters;
        if (field.source === 'client-contacts') return this.loadingContacts;
        if (field.name === 'signature') return this.loadingClientUsers;
        return false;
    }

    onDropdownChange(field: TemplateField, event: any): void {
        // Handle product selection
        if (field.name === 'productId' && event.value) {
            // Auto-fill batch number if field exists
            const batchNumberField = this.templateConfig?.fields.find((f) => f.name === 'batchNumber');
            if (batchNumberField) {
                this.form.patchValue({ batchNumber: this.batchNumber });
            }

            // Auto-fill lot number if template uses lotNumber
            const selectedProduct = this.products.find((p) => p.id === event.value);
            const lotNumberValue = selectedProduct?.batchLotNumber ?? '';
            if (this.form.get('lotNumber')) {
                this.form.patchValue({ lotNumber: lotNumberValue });
            }


            this.applySystemFieldLocks();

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

            const response = await firstValueFrom(
                this.http.post(
                    `${APP_CONFIG.apiUrl}/shipments/${this.shipmentId}/products/${productId}/generate-test-request-pdf`,
                    formData,
                    { responseType: 'blob', withCredentials: true },
                ),
            );

            if (!response) {
                throw new Error('No PDF returned from server');
            }

            const blob = new Blob([response], { type: 'application/pdf' });
            this.setPreviewFromBlob(blob);

            // Load recipients automatically when entering preview mode
            const testerOrganizationId = formData.testingOrganizationId;
            if (testerOrganizationId) {
                this.loadRecipientContactsForTesterOrganization(testerOrganizationId);
            }
        } catch (err: any) {
            console.error('Error generating PDF:', err);
            this.error = await this.extractErrorMessage(err, 'Failed to generate PDF. Please try again.');
        } finally {
            this.generating = false;
        }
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

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ProductSelectorComponent } from '../../../../../shared/components/entity-selection';
import { ContactSelectorComponent } from '../../../../../shared/components/entity-selection';

interface DispositionProcessConfig {
    productId: string;
    qaDocPackageProviderContactId: string;
    receivingDocsProviderContactId: string;
    tempDataLoggerContactId: string;
    samplingRequired: boolean;
    samplingNotes: string;
    packagingInspectionByQnc: boolean;
    testSampleRequiresDatalogger: boolean;
    sampleRequestEmailTo: string;
    sampleRequestEmailCc: string;
    releaseNotificationFormat: string;
    approvalEmailTo: string;
    approvalEmailCc: string;
    assessmentNotes: string;
    notes: string;
}

@Component({
    selector: 'qc-disposition-process-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        DropdownModule,
        CheckboxModule,
        TextareaModule,
        ProductSelectorComponent,
        ContactSelectorComponent,
    ],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <div class="form-field">
                    <qc-product-selector
                        label="Product"
                        [required]="true"
                        [disabled]="isReadOnly"
                        [initialValue]="getInitialProduct()"
                        (productSelected)="onProductSelected($event)"
                        (productCleared)="onProductCleared()"
                        [class.ng-invalid]="hasFieldError('productId')"
                    />
                    <div *ngIf="getFieldError('productId')" class="error-message">This field is required</div>
                </div>

                <div class="pt-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div class="form-field">
                            <qc-contact-selector
                                label="QA Doc Package Provider Contact *"
                                [showCreateButton]="true"
                                [disabled]="isReadOnly"
                                [initialValue]="getInitialQaDocContact()"
                                (contactSelected)="onQaDocContactSelected($event)"
                                (contactCleared)="onQaDocContactCleared()"
                                [class.ng-invalid]="hasFieldError('qaDocPackageProviderContactId')"
                            />
                            <div *ngIf="getFieldError('qaDocPackageProviderContactId')" class="error-message">
                                This field is required
                            </div>
                        </div>

                        <div class="form-field">
                            <qc-contact-selector
                                label="Receiving Docs Provider Contact *"
                                [showCreateButton]="true"
                                [disabled]="isReadOnly"
                                [initialValue]="getInitialReceivingDocsContact()"
                                (contactSelected)="onReceivingDocsContactSelected($event)"
                                (contactCleared)="onReceivingDocsContactCleared()"
                                [class.ng-invalid]="hasFieldError('receivingDocsProviderContactId')"
                            />
                            <div *ngIf="getFieldError('receivingDocsProviderContactId')" class="error-message">
                                This field is required
                            </div>
                        </div>

                        <div class="form-field">
                            <qc-contact-selector
                                label="Temperature Data Logger Contact *"
                                [showCreateButton]="true"
                                [disabled]="isReadOnly"
                                [initialValue]="getInitialTempDataLoggerContact()"
                                (contactSelected)="onTempDataLoggerContactSelected($event)"
                                (contactCleared)="onTempDataLoggerContactCleared()"
                            />
                        </div>
                    </div>
                </div>

                <div class="border-t border-t-gray-200 mt-8 pt-6">
                    <div class="space-y-4">
                        <div class="flex items-center gap-3">
                            <p-checkbox formControlName="samplingRequired" [binary]="true" />
                            <label class=" font-medium text-gray-700"> Sampling Required </label>
                        </div>

                        <div *ngIf="form.get('samplingRequired')?.value" class="form-field">
                            <textarea
                                pTextarea
                                formControlName="samplingNotes"
                                placeholder="Notes about sampling requirements and procedures"
                                rows="3"
                                class="w-full"
                                [readonly]="isReadOnly"
                            >
                            </textarea>
                        </div>

                        <div class="flex items-center gap-3">
                            <p-checkbox formControlName="packagingInspectionByQnc" [binary]="true" />
                            <label class=" font-medium text-gray-700"> Packaging Inspection Performed by Q&C </label>
                        </div>

                        <div class="flex items-center gap-3">
                            <p-checkbox formControlName="testSampleRequiresDatalogger" [binary]="true" />
                            <label class=" font-medium text-gray-700"> Test Sample Requires Data Logger </label>
                        </div>
                    </div>
                </div>

                <div class="border-t border-t-gray-200 pt-6">
                    <div class="space-y-6">
                        <div>
                            <h5 class="text-lg font-bold mb-3">Sample Request Emails</h5>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div class="form-field">
                                    <label class="block text-sm mb-1"> To Email </label>
                                    <input
                                        pInputText
                                        formControlName="sampleRequestEmailTo"
                                        type="email"
                                        placeholder="samples@example.com"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                </div>

                                <div class="form-field">
                                    <label class="block text-sm mb-1"> CC Emails </label>
                                    <input
                                        pInputText
                                        formControlName="sampleRequestEmailCc"
                                        placeholder="cc1@example.com, cc2@example.com"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                </div>
                            </div>
                        </div>

                        <div>
                            <h5 class="text-lg font-bold mb-3">Approval Emails</h5>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div class="form-field">
                                    <label class="block text-sm mb-1"> To Email </label>
                                    <input
                                        pInputText
                                        formControlName="approvalEmailTo"
                                        type="email"
                                        placeholder="approval@example.com"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                </div>

                                <div class="form-field">
                                    <label class="block text-sm mb-1"> CC Emails </label>
                                    <input
                                        pInputText
                                        formControlName="approvalEmailCc"
                                        placeholder="cc1@example.com, cc2@example.com"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                </div>
                            </div>
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1"> Release Notification Subject Format </label>
                            <input
                                pInputText
                                formControlName="releaseNotificationFormat"
                                placeholder="Release Notification: {{ '{' }}ProductName{{ '}' }}"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                            <div class="text-xs text-gray-500 mt-1">
                                Use {{ '{' }}ProductName{{ '}' }} as placeholder for dynamic product name
                            </div>
                        </div>
                    </div>
                </div>

                <div class="border-t border-t-gray-200 pt-6">
                    <h4 class="text-lg font-bold mb-3">Additional Information</h4>

                    <div class="space-y-4">
                        <div class="form-field">
                            <label class="block text-sm mb-1"> Assessment Notes </label>
                            <textarea
                                pTextarea
                                formControlName="assessmentNotes"
                                placeholder="General notes on disposition/assessment process"
                                rows="3"
                                class="w-full"
                                [readonly]="isReadOnly"
                            >
                            </textarea>
                        </div>

                        <div class="form-field">
                            <label class="block text-sm mb-1"> General Notes </label>
                            <textarea
                                pTextarea
                                formControlName="notes"
                                placeholder="General disposition process notes"
                                rows="3"
                                class="w-full"
                                [readonly]="isReadOnly"
                            >
                            </textarea>
                        </div>
                    </div>
                </div>
            </form>
        </div>
    `,
    styles: [
        `
            .form-field > * + * {
                margin-top: 0.25rem;
            }

            .error-message {
                color: #f43f5e;
                font-size: 0.75rem;
                margin-top: 0.25rem;
            }

            :host ::ng-deep .p-dropdown {
                width: 100%;
            }

            :host ::ng-deep .ng-invalid.ng-touched {
                border-color: #f43f5e;
            }

            :host ::ng-deep qc-contact-selector.ng-invalid ::ng-deep .p-autocomplete,
            :host ::ng-deep qc-product-selector.ng-invalid ::ng-deep .p-autocomplete {
                border-color: #f43f5e;
            }
        `,
    ],
})
export class DispositionProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.DISPOSITION_PROCESS;

    private cachedInitialProduct: any = null;
    private cachedInitialQaDocContact: any = null;
    private cachedInitialReceivingDocsContact: any = null;
    private cachedInitialTempDataLoggerContact: any = null;
    private lastInitialDataHash: string = '';

    createForm(): FormGroup {
        return this.fb.group({
            productId: ['', [Validators.required]],
            qaDocPackageProviderContactId: ['', [Validators.required]],
            receivingDocsProviderContactId: ['', [Validators.required]],
            tempDataLoggerContactId: [''],
            samplingRequired: [false],
            samplingNotes: [''],
            packagingInspectionByQnc: [false],
            testSampleRequiresDatalogger: [false],
            sampleRequestEmailTo: ['', [Validators.email]],
            sampleRequestEmailCc: [''],
            releaseNotificationFormat: [''],
            approvalEmailTo: ['', [Validators.email]],
            approvalEmailCc: [''],
            assessmentNotes: [''],
            notes: [''],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();

        if (!this.initialData?.releaseNotificationFormat) {
            this.form.patchValue({
                releaseNotificationFormat: 'Release Notification: {ProductName}',
            });
        }
    }

    getInitialProduct(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialProduct;
    }

    private refreshCachedValues(): void {
        this.cachedInitialProduct = this.buildInitialProduct();
        this.cachedInitialQaDocContact = this.buildInitialQaDocContact();
        this.cachedInitialReceivingDocsContact = this.buildInitialReceivingDocsContact();
        this.cachedInitialTempDataLoggerContact = this.buildInitialTempDataLoggerContact();
    }

    private getInitialDataHash(): string {
        if (!this.initialData) return '';
        return JSON.stringify({
            productId: this.initialData.productId,
            productName: this.initialData.productName,
            qaDocPackageProviderContactId: this.initialData.qaDocPackageProviderContactId,
            qaDocPackageProviderContactName: this.initialData.qaDocPackageProviderContactName,
            receivingDocsProviderContactId: this.initialData.receivingDocsProviderContactId,
            receivingDocsProviderContactName: this.initialData.receivingDocsProviderContactName,
            tempDataLoggerContactId: this.initialData.tempDataLoggerContactId,
            tempDataLoggerContactName: this.initialData.tempDataLoggerContactName,
        });
    }

    private buildInitialProduct(): any {
        if (this.initialData && this.initialData.productId) {
            if (this.initialData.productName) {
                return {
                    id: this.initialData.productId,
                    productName: this.initialData.productName,
                };
            } else {
                return {
                    id: this.initialData.productId,
                };
            }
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

    getInitialQaDocContact(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialQaDocContact;
    }

    private buildInitialQaDocContact(): any {
        if (this.initialData && this.initialData.qaDocPackageProviderContactId) {
            if (this.initialData.qaDocPackageProviderContactName) {
                return {
                    id: this.initialData.qaDocPackageProviderContactId,
                    fullName: this.initialData.qaDocPackageProviderContactName,
                };
            } else {
                return {
                    id: this.initialData.qaDocPackageProviderContactId,
                };
            }
        }
        return null;
    }

    onQaDocContactSelected(contact: any): void {
        this.form.patchValue({
            qaDocPackageProviderContactId: contact.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onQaDocContactCleared(): void {
        this.form.patchValue({
            qaDocPackageProviderContactId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    getInitialReceivingDocsContact(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialReceivingDocsContact;
    }

    private buildInitialReceivingDocsContact(): any {
        if (this.initialData && this.initialData.receivingDocsProviderContactId) {
            if (this.initialData.receivingDocsProviderContactName) {
                return {
                    id: this.initialData.receivingDocsProviderContactId,
                    fullName: this.initialData.receivingDocsProviderContactName,
                };
            } else {
                return {
                    id: this.initialData.receivingDocsProviderContactId,
                };
            }
        }
        return null;
    }

    onReceivingDocsContactSelected(contact: any): void {
        this.form.patchValue({
            receivingDocsProviderContactId: contact.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onReceivingDocsContactCleared(): void {
        this.form.patchValue({
            receivingDocsProviderContactId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    getInitialTempDataLoggerContact(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialTempDataLoggerContact;
    }

    private buildInitialTempDataLoggerContact(): any {
        if (this.initialData && this.initialData.tempDataLoggerContactId) {
            if (this.initialData.tempDataLoggerContactName) {
                return {
                    id: this.initialData.tempDataLoggerContactId,
                    fullName: this.initialData.tempDataLoggerContactName,
                };
            } else {
                return {
                    id: this.initialData.tempDataLoggerContactId,
                };
            }
        }
        return null;
    }

    onTempDataLoggerContactSelected(contact: any): void {
        this.form.patchValue({
            tempDataLoggerContactId: contact.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onTempDataLoggerContactCleared(): void {
        this.form.patchValue({
            tempDataLoggerContactId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    getInitialContact(label: string): any {
        switch (label) {
            case 'QA Doc Package Provider Contact':
                return this.getInitialQaDocContact();
            case 'Receiving Docs Provider Contact':
                return this.getInitialReceivingDocsContact();
            case 'Temperature Data Logger Contact':
                return this.getInitialTempDataLoggerContact();
            default:
                return null;
        }
    }
}

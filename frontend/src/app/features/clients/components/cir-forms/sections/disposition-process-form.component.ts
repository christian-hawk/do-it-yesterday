import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ProductSelectorComponent, ContactSelectorComponent } from '../../../../../shared/components/entity-selection';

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
                <!-- Product Selection -->
                <qc-product-selector
                    label="Product"
                    [required]="true"
                    [disabled]="isReadOnly"
                    [initialValue]="getInitialProduct()"
                    (productSelected)="onProductSelected($event)"
                    (productCleared)="onProductCleared()"
                />

                <!-- Contact References -->
                <div class="border-t pt-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Contact References</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <qc-contact-selector
                            label="QA Doc Package Provider Contact"
                            [disabled]="isReadOnly"
                            [initialValue]="getInitialQaDocContact()"
                            (contactSelected)="onQaDocContactSelected($event)"
                            (contactCleared)="onQaDocContactCleared()"
                        />

                        <qc-contact-selector
                            label="Receiving Docs Provider Contact"
                            [disabled]="isReadOnly"
                            [initialValue]="getInitialReceivingDocsContact()"
                            (contactSelected)="onReceivingDocsContactSelected($event)"
                            (contactCleared)="onReceivingDocsContactCleared()"
                        />

                        <qc-contact-selector
                            label="Temperature Data Logger Contact"
                            [disabled]="isReadOnly"
                            [initialValue]="getInitialTempDataLoggerContact()"
                            (contactSelected)="onTempDataLoggerContactSelected($event)"
                            (contactCleared)="onTempDataLoggerContactCleared()"
                        />
                    </div>
                </div>

                <!-- Sampling Configuration -->
                <div class="border-t pt-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Sampling & Testing</h4>

                    <div class="space-y-4">
                        <div class="flex items-center gap-3">
                            <p-checkbox formControlName="samplingRequired" [binary]="true" [disabled]="isReadOnly" />
                            <label class=" font-medium text-gray-700"> Sampling Required </label>
                        </div>

                        <div *ngIf="form.get('samplingRequired')?.value" class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1"> Sampling Notes </label>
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
                            <p-checkbox
                                formControlName="packagingInspectionByQnc"
                                [binary]="true"
                                [disabled]="isReadOnly"
                            />
                            <label class=" font-medium text-gray-700"> Packaging Inspection Performed by Q&C </label>
                        </div>

                        <div class="flex items-center gap-3">
                            <p-checkbox
                                formControlName="testSampleRequiresDatalogger"
                                [binary]="true"
                                [disabled]="isReadOnly"
                            />
                            <label class=" font-medium text-gray-700"> Test Sample Requires Data Logger </label>
                        </div>
                    </div>
                </div>

                <!-- Email Configuration -->
                <div class="border-t pt-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Email Configuration</h4>

                    <div class="space-y-6">
                        <!-- Sample Request Emails -->
                        <div>
                            <h5 class="text-md font-medium text-gray-700 mb-3">Sample Request Emails</h5>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1"> To Email </label>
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
                                    <label class="block  font-medium text-gray-700 mb-1"> CC Emails </label>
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

                        <!-- Approval Emails -->
                        <div>
                            <h5 class="text-md font-medium text-gray-700 mb-3">Approval Emails</h5>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1"> To Email </label>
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
                                    <label class="block  font-medium text-gray-700 mb-1"> CC Emails </label>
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

                        <!-- Release Notification Format -->
                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1">
                                Release Notification Subject Format
                            </label>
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

                <!-- Notes -->
                <div class="border-t pt-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Additional Information</h4>

                    <div class="space-y-4">
                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1"> Assessment Notes </label>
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
                            <label class="block  font-medium text-gray-700 mb-1"> General Notes </label>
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
        `,
    ],
})
export class DispositionProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.DISPOSITION_PROCESS;

    createForm(): FormGroup {
        return this.fb.group({
            productId: [''],
            qaDocPackageProviderContactId: [''],
            receivingDocsProviderContactId: [''],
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

    getInitialQaDocContact(): any {
        if (this.initialData && this.initialData.qaDocPackageProviderContactId) {
            return { id: this.initialData.qaDocPackageProviderContactId };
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
        if (this.initialData && this.initialData.receivingDocsProviderContactId) {
            return { id: this.initialData.receivingDocsProviderContactId };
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
        if (this.initialData && this.initialData.tempDataLoggerContactId) {
            return { id: this.initialData.tempDataLoggerContactId };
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
}

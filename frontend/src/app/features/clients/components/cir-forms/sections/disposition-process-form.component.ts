import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ProductFormComponent, ProductFormMode } from '../../../../../shared/components/forms/product-form.component';
import { ContactSelectorComponent } from '../../../../../shared/components/entity-selection/contact-selector.component';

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
        ProductFormComponent,
        ContactSelectorComponent,
    ],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <div class="form-field">
                    <qc-product-form
                        [mode]="ProductFormMode.SELECTOR"
                        label="Product"
                        [required]="true"
                        [disabled]="isReadOnly"
                        [initialProduct]="initialProduct"
                        (productSelected)="onProductSelected($event)"
                        (productCleared)="onProductCleared()"
                        (validationChange)="onProductValidationChange($event)"
                        #productSelector
                    ></qc-product-form>
                </div>

                <div class="pt-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div class="form-field">
                            <qc-contact-selector
                                label="QA Doc Package Provider Contact"
                                [required]="true"
                                [showCreateButton]="true"
                                [disabled]="isReadOnly"
                                [initialValue]="initialQaDocContact"
                                (contactSelected)="onQaDocContactSelected($event)"
                                (contactCleared)="onQaDocContactCleared()"
                                (validationChange)="onQaDocContactValidationChange($event)"
                                #qaDocContactSelector
                            />
                        </div>

                        <div class="form-field">
                            <qc-contact-selector
                                label="Receiving Docs Provider Contact"
                                [required]="true"
                                [showCreateButton]="true"
                                [disabled]="isReadOnly"
                                [initialValue]="initialReceivingDocsContact"
                                (contactSelected)="onReceivingDocsContactSelected($event)"
                                (contactCleared)="onReceivingDocsContactCleared()"
                                (validationChange)="onReceivingDocsContactValidationChange($event)"
                                #receivingDocsContactSelector
                            />
                        </div>

                        <div class="form-field">
                            <qc-contact-selector
                                label="Temperature Data Logger Contact"
                                [required]="true"
                                [showCreateButton]="true"
                                [disabled]="isReadOnly"
                                [initialValue]="initialTempDataLoggerContact"
                                (contactSelected)="onTempDataLoggerContactSelected($event)"
                                (contactCleared)="onTempDataLoggerContactCleared()"
                                (validationChange)="onTempDataLoggerContactValidationChange($event)"
                                #tempDataLoggerContactSelector
                            />
                        </div>
                    </div>
                </div>

                <div class="border-t border-t-gray-200 mt-8 pt-6">
                    <div class="space-y-4">
                        <div class="flex items-center gap-3">
                            <p-checkbox
                                formControlName="samplingRequired"
                                [binary]="true"
                                inputId="samplingRequired"
                                class="flex items-center"
                            />
                            <label for="samplingRequired"> Sampling Required </label>
                        </div>

                        <div *ngIf="form.get('samplingRequired')?.value" class="form-field">
                            <textarea
                                pTextarea
                                formControlName="samplingNotes"
                                placeholder="Notes about sampling requirements and procedures"
                                rows="3"
                                class="w-full"
                                [readonly]="isReadOnly"
                                [autoResize]="true"
                            >
                            </textarea>
                        </div>

                        <div class="flex items-center gap-3">
                            <p-checkbox
                                formControlName="packagingInspectionByQnc"
                                [binary]="true"
                                inputId="packagingInspectionByQnc"
                                class="flex items-center"
                            />
                            <label for="packagingInspectionByQnc"> Packaging Inspection Performed by Q&C </label>
                        </div>

                        <div *ngIf="form.get('packagingInspectionByQnc')?.value" class="form-field">
                            <textarea
                                pTextarea
                                formControlName="packagingInspectionByQncComments"
                                placeholder="Comments about packaging inspection performed by Q&C"
                                rows="3"
                                class="w-full"
                                [readonly]="isReadOnly"
                                [autoResize]="true"
                            >
                            </textarea>
                        </div>

                        <div class="flex items-center gap-3">
                            <p-checkbox
                                formControlName="testSampleRequiresDatalogger"
                                [binary]="true"
                                inputId="testSampleRequiresDatalogger"
                                class="flex items-center"
                            />
                            <label for="testSampleRequiresDatalogger"> Test Sample Requires Data Logger </label>
                        </div>

                        <div *ngIf="form.get('testSampleRequiresDatalogger')?.value" class="form-field">
                            <textarea
                                pTextarea
                                formControlName="testSampleRequiresDataloggerComments"
                                placeholder="Comments about test sample datalogger requirements"
                                rows="3"
                                class="w-full"
                                [readonly]="isReadOnly"
                                [autoResize]="true"
                            >
                            </textarea>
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
})
export class DispositionProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.DISPOSITION_PROCESS;
    readonly ProductFormMode = ProductFormMode;

    @ViewChild('productSelector') productSelector!: ProductFormComponent;
    @ViewChild('qaDocContactSelector') qaDocContactSelector!: ContactSelectorComponent;
    @ViewChild('receivingDocsContactSelector') receivingDocsContactSelector!: ContactSelectorComponent;
    @ViewChild('tempDataLoggerContactSelector') tempDataLoggerContactSelector!: ContactSelectorComponent;

    private cachedInitialProduct: any = null;
    private cachedInitialQaDocContact: any = null;
    private cachedInitialReceivingDocsContact: any = null;
    private cachedInitialTempDataLoggerContact: any = null;
    private lastInitialDataHash: string = '';

    // Use getters instead of methods to avoid constant calls from template
    get initialProduct(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialProduct;
    }

    get initialQaDocContact(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialQaDocContact;
    }

    get initialReceivingDocsContact(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialReceivingDocsContact;
    }

    get initialTempDataLoggerContact(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialTempDataLoggerContact;
    }

    createForm(): FormGroup {
        return this.fb.group({
            id: [null], // ✅ Dodałem pole ID!
            productId: ['', [Validators.required]],
            productName: [''],
            qaDocPackageProviderContactId: ['', [Validators.required]],
            receivingDocsProviderContactId: ['', [Validators.required]],
            tempDataLoggerContactId: [''],
            samplingRequired: [false],
            samplingNotes: [''],
            packagingInspectionByQnc: [false],
            packagingInspectionByQncComments: [''],
            testSampleRequiresDatalogger: [false],
            testSampleRequiresDataloggerComments: [''],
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
            productName: product.productName,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onProductCleared(): void {
        this.form.patchValue({
            productId: '',
            productName: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onProductValidationChange(isValid: boolean): void {
        const control = this.form.get('productId');
        if (control) {
            if (isValid) {
                control.setErrors(null);
            } else {
                control.setErrors({ required: true });
            }
        }
        this.validationChange.emit(this.isValid);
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

    onQaDocContactValidationChange(isValid: boolean): void {
        const control = this.form.get('qaDocPackageProviderContactId');
        if (control) {
            if (isValid) {
                control.setErrors(null);
            } else {
                control.setErrors({ required: true });
            }
        }
        this.validationChange.emit(this.isValid);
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

    onReceivingDocsContactValidationChange(isValid: boolean): void {
        const control = this.form.get('receivingDocsProviderContactId');
        if (control) {
            if (isValid) {
                control.setErrors(null);
            } else {
                control.setErrors({ required: true });
            }
        }
        this.validationChange.emit(this.isValid);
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

    onTempDataLoggerContactValidationChange(isValid: boolean): void {
        const control = this.form.get('tempDataLoggerContactId');
        if (control) {
            if (isValid) {
                control.setErrors(null);
            } else {
                control.setErrors({ required: true });
            }
        }
        this.validationChange.emit(this.isValid);
    }

    getInitialContact(label: string): any {
        switch (label) {
            case 'QA Doc Package Provider Contact':
                return this.initialQaDocContact;
            case 'Receiving Docs Provider Contact':
                return this.initialReceivingDocsContact;
            case 'Temperature Data Logger Contact':
                return this.initialTempDataLoggerContact;
            default:
                return null;
        }
    }

    validateAndShowErrors(): void {
        console.log('Form validation - Status:', this.form.status);

        this.form.markAllAsTouched();
        this.form.updateValueAndValidity();

        // Mark selector components as touched to trigger validation
        this.productSelector?.markAsTouched();
        this.qaDocContactSelector?.markAsTouched();
        this.receivingDocsContactSelector?.markAsTouched();
        this.tempDataLoggerContactSelector?.markAsTouched();

        if (this.form.invalid) {
            console.log('Form contains errors');
            // Scroll to first error field
            const firstErrorField = document.querySelector('.border-red-500');
            if (firstErrorField) {
                firstErrorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        } else {
            console.log('Form is valid!');
        }
    }

    override validate(): boolean {
        console.log('Disposition process form validate() called');
        this.validateAndShowErrors();
        return this.form.valid;
    }
}

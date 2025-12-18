import { Component, OnInit, ViewChild, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, AbstractControl, ValidationErrors } from '@angular/forms';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ProductFormComponent, ProductFormMode } from '../../../../../features/mpd/components/product-forms';
import {
    MultiContactManagerComponent,
    ContactWithType,
} from '../../../../../shared/components/entity-selection/multi-contact-manager.component';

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
        MultiContactManagerComponent,
        ConfirmDialogModule
    ],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <div class="form-field">
                    <qc-product-form
                        [mode]="ProductFormMode.SELECTOR"
                        label="Product"
                        [required]="false"
                        [disabled]="isReadOnly"
                        [initialProduct]="initialProduct"
                        (productSelected)="onProductSelected($event)"
                        (productCleared)="onProductCleared()"
                        (validationChange)="onProductValidationChange($event)"
                        #productSelector
                    ></qc-product-form>
                </div>

                <div class="pt-6">
                    <div class="space-y-6">
                        <div>
                            <qc-multi-contact-manager
                                label="QA Doc Package Provider Contacts"
                                contactType="QA_DOC_PACKAGE_PROVIDER"
                                [required]="false"
                                [disabled]="isReadOnly"
                                [initialContacts]="qaDocContacts"
                                (contactsChange)="onQaDocContactsChange($event)"
                                (validationChange)="onQaDocContactsValidationChange($event)"
                            />
                        </div>

                        <div>
                            <qc-multi-contact-manager
                                label="Receiving Docs Provider Contacts"
                                contactType="RECEIVING_DOCS_PROVIDER"
                                [required]="false"
                                [disabled]="isReadOnly"
                                [initialContacts]="receivingDocsContacts"
                                (contactsChange)="onReceivingDocsContactsChange($event)"
                                (validationChange)="onReceivingDocsContactsValidationChange($event)"
                            />
                        </div>

                        <div>
                            <qc-multi-contact-manager
                                label="Temperature Data Logger Contacts"
                                contactType="TEMP_DATA_LOGGER"
                                [required]="false"
                                [disabled]="isReadOnly"
                                [initialContacts]="tempDataLoggerContacts"
                                (contactsChange)="onTempDataLoggerContactsChange($event)"
                                (validationChange)="onTempDataLoggerContactsValidationChange($event)"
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

                        <div class="form-field">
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

                        <div class="form-field">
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

                        <div class="form-field">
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
                            <div class="text-xs text-gray-500 mb-3">Separate multiple email addresses with commas</div>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div class="form-field">
                                    <label class="block text-sm mb-1"> To Email </label>
                                    <input
                                        pInputText
                                        formControlName="sampleRequestEmailTo"
                                        placeholder="samples@example.com, backup@example.com"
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
                            <div class="text-xs text-gray-500 mb-3">Separate multiple email addresses with commas</div>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div class="form-field">
                                    <label class="block text-sm mb-1"> To Email </label>
                                    <input
                                        pInputText
                                        formControlName="approvalEmailTo"
                                        placeholder="approval@example.com, manager@example.com"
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
        <p-confirmDialog/>
    `,
})
export class DispositionProcessFormComponent extends BaseFormComponent implements OnInit, OnDestroy {
    sectionId = FormSectionType.DISPOSITION_PROCESS;
    readonly ProductFormMode = ProductFormMode;

    @ViewChild('productSelector') productSelector!: ProductFormComponent;

    qaDocContacts: ContactWithType[] = [];
    receivingDocsContacts: ContactWithType[] = [];
    tempDataLoggerContacts: ContactWithType[] = [];

    private initialQaDocContacts: ContactWithType[] = [];
    private initialReceivingDocsContacts: ContactWithType[] = [];
    private initialTempDataLoggerContacts: ContactWithType[] = [];

    private readonly accumulatedDeletedContactIds: Set<string> = new Set();

    private contactChangeDebounceTimer?: number;

    private cachedInitialProduct: any = null;
    private lastInitialDataHash: string = '';

    static multiEmailValidator(control: AbstractControl): ValidationErrors | null {
        const value = control.value;
        if (!value || value.trim() === '') {
            return null;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const emails = value
            .split(',')
            .map((email: string) => email.trim())
            .filter((email: string) => email.length > 0);

        for (const email of emails) {
            if (!emailRegex.test(email)) {
                console.log('invalid email', email);
                return { invalidEmail: { value: email } };
            }
        }

        return null;
    }

    get initialProduct(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.cachedInitialProduct = this.buildInitialProduct();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialProduct;
    }

    createForm(): FormGroup {
        return this.fb.group({
            id: [null],
            productId: [''],
            productName: [''],
            samplingRequired: [false],
            samplingNotes: [''],
            packagingInspectionByQnc: [false],
            packagingInspectionByQncComments: [''],
            testSampleRequiresDatalogger: [false],
            testSampleRequiresDataloggerComments: [''],
            sampleRequestEmailTo: ['', [DispositionProcessFormComponent.multiEmailValidator]],
            sampleRequestEmailCc: ['', [DispositionProcessFormComponent.multiEmailValidator]],
            releaseNotificationFormat: [''],
            approvalEmailTo: ['', [DispositionProcessFormComponent.multiEmailValidator]],
            approvalEmailCc: ['', [DispositionProcessFormComponent.multiEmailValidator]],
            assessmentNotes: [''],
            notes: [''],
            contacts: [[] as ContactWithType[]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();

        const currentHash = this.getInitialDataHash();
        if (this.lastInitialDataHash !== currentHash) {
            this.lastInitialDataHash = currentHash;

            if (this.initialData?.productId) {
                this.form.patchValue({
                    productId: this.initialData.productId,
                    productName: this.initialData.productName || '',
                });
            }
        }

        if (!this.initialData?.releaseNotificationFormat) {
            this.form.patchValue({
                releaseNotificationFormat: 'Release Notification: (ProductName)',
            });
        }

        this.initializeContactArrays();
    }

    private initializeContactArrays(): void {
        this.qaDocContacts = [];
        this.receivingDocsContacts = [];
        this.tempDataLoggerContacts = [];
        this.initialQaDocContacts = [];
        this.initialReceivingDocsContacts = [];
        this.initialTempDataLoggerContacts = [];

        if (this.initialData?.contacts) {
            this.initialData.contacts.forEach((contact: any, index: number) => {
                const contactWithType: ContactWithType = {
                    contactId: contact.contactId,
                    contactType: contact.contactType,
                    fullName: contact.fullName || '',
                    email: contact.email || '',
                    phone: contact.phone || '',
                    positionTitle: contact.positionTitle || '',
                };

                switch (contact.contactType) {
                    case 'QA_DOC_PACKAGE_PROVIDER':
                        this.qaDocContacts.push(contactWithType);
                        this.initialQaDocContacts.push({ ...contactWithType });
                        break;
                    case 'RECEIVING_DOCS_PROVIDER':
                        this.receivingDocsContacts.push(contactWithType);
                        this.initialReceivingDocsContacts.push({ ...contactWithType });
                        break;
                    case 'TEMP_DATA_LOGGER':
                        this.tempDataLoggerContacts.push(contactWithType);
                        this.initialTempDataLoggerContacts.push({ ...contactWithType });
                        break;
                }
            });
        }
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
        console.log('emit1')
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onProductCleared(): void {
        this.form.patchValue({
            productId: '',
            productName: '',
        });
        console.log('emit1')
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
        this.validationChange.emit(this.form.valid);
    }

    onQaDocContactsChange(contacts: ContactWithType[]): void {
        this.qaDocContacts = contacts;
        this.debouncedFormChange();
    }

    onQaDocContactsValidationChange(isValid: boolean): void {
        const overallValid = this.form.valid; // Form is already valid since contacts are not required
        this.validationChange.emit(overallValid);
    }

    onReceivingDocsContactsChange(contacts: ContactWithType[]): void {
        this.receivingDocsContacts = contacts;
        this.debouncedFormChange();
    }

    onReceivingDocsContactsValidationChange(isValid: boolean): void {
        // Calculate overall validation including contacts and form
        const overallValid = this.form.valid; // Form is already valid since contacts are not required
        this.validationChange.emit(overallValid);
    }

    onTempDataLoggerContactsChange(contacts: ContactWithType[]): void {
        this.tempDataLoggerContacts = contacts;
        this.debouncedFormChange();
    }

    onTempDataLoggerContactsValidationChange(isValid: boolean): void {
        // Calculate overall validation including contacts and form
        const overallValid = this.form.valid; // Form is already valid since contacts are not required
        this.validationChange.emit(overallValid);
    }

    private getDeletedContactIds(): string[] {
        const currentDeletedIds: string[] = [];

        const trackDeletedContacts = (initialContacts: ContactWithType[], currentContacts: ContactWithType[]) => {
            const currentContactMap = new Map<string, number>();
            currentContacts.forEach(contact => {
                if (contact.contactId) {
                    const key = this.getContactKey(contact);
                    currentContactMap.set(key, (currentContactMap.get(key) || 0) + 1);
                }
            });

            initialContacts.forEach(initialContact => {
                if (initialContact.contactId) {
                    const key = this.getContactKey(initialContact);
                    const currentCount = currentContactMap.get(key) || 0;

                    
                    if (currentCount === 0) {
                        currentDeletedIds.push(initialContact.contactId);
                        this.accumulatedDeletedContactIds.add(initialContact.contactId);
                    } else {
                        currentContactMap.set(key, currentCount - 1);
                    }
                }
            });
        };

        trackDeletedContacts(this.initialQaDocContacts, this.qaDocContacts);
        trackDeletedContacts(this.initialReceivingDocsContacts, this.receivingDocsContacts);
        trackDeletedContacts(this.initialTempDataLoggerContacts, this.tempDataLoggerContacts);

        return Array.from(new Set([...currentDeletedIds, ...this.accumulatedDeletedContactIds]));
    }

    private getContactKey(contact: ContactWithType): string {
        return `${contact.contactId}|${contact.fullName || ''}|${contact.email || ''}|${contact.phone || ''}`;
    }

    private getAllContacts(): ContactWithType[] {
        const allContacts = [...this.qaDocContacts, ...this.receivingDocsContacts, ...this.tempDataLoggerContacts];
        return allContacts.filter((contact) => {
            return (contact.contactId && contact.contactId.trim() !== '') ||
                (contact.fullName && contact.fullName.trim() !== '');
        });
    }

    private debouncedFormChange(): void {
        if (this.contactChangeDebounceTimer) {
            clearTimeout(this.contactChangeDebounceTimer);
        }

        this.contactChangeDebounceTimer = window.setTimeout(() => {
            const formValue = this.form.value;
            const currentContacts = this.getAllContacts();
            const deletedContactIds = this.getDeletedContactIds();

           
            if (currentContacts.length > 0 || deletedContactIds.length > 0) {
                formValue.contacts = currentContacts;
                formValue.deletedContactIds = deletedContactIds;
            }


            this.formChange.emit(formValue);
            this.validationChange.emit(this.isValid);
        }, 300);
    }

    validateAndShowErrors(): void {
        this.form.markAllAsTouched();
        this.form.updateValueAndValidity();
        this.productSelector?.markAsTouched();

        if (this.form.invalid) {
            const firstErrorField = document.querySelector('.border-red-500');
            if (firstErrorField) {
                firstErrorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    }

    override validate(): boolean {
        this.validateAndShowErrors();
        return this.form.valid;
    }

    override ngOnDestroy(): void {
        if (this.contactChangeDebounceTimer) {
            clearTimeout(this.contactChangeDebounceTimer);
        }
    }
}

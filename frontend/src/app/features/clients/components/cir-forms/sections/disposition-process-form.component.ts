import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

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
        TextareaModule
    ],
    template: `
        <div class="space-y-6">
                    <form [formGroup]="form" class="space-y-6">
                        <!-- Product Selection -->
                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1" for="productId">
                                Product *
                            </label>
                            <input
                                pInputText
                                id="productId"
                                formControlName="productId"
                                placeholder="Select or enter product ID"
                                class="w-full"
                                [class.ng-invalid]="hasFieldError('productId')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('productId')" class="error-message">
                                {{ getFieldError('productId') }}
                            </div>
                            <div class="text-xs text-gray-500 mt-1">
                                This will be linked to products when they are created
                            </div>
                        </div>

                        <!-- Contact References -->
                        <div class="border-t pt-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Contact References</h4>
                            
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        QA Doc Package Provider Contact
                                    </label>
                                    <input
                                        pInputText
                                        formControlName="qaDocPackageProviderContactId"
                                        placeholder="Contact ID for QA documentation provider"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                </div>

                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Receiving Docs Provider Contact
                                    </label>
                                    <input
                                        pInputText
                                        formControlName="receivingDocsProviderContactId"
                                        placeholder="Contact ID for receiving documentation"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                </div>

                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Temperature Data Logger Contact
                                    </label>
                                    <input
                                        pInputText
                                        formControlName="tempDataLoggerContactId"
                                        placeholder="Contact ID for temperature data logger"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                </div>
                            </div>
                        </div>

                        <!-- Sampling Configuration -->
                        <div class="border-t pt-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Sampling & Testing</h4>
                            
                            <div class="space-y-4">
                                <div class="flex items-center gap-3">
                                    <p-checkbox 
                                        formControlName="samplingRequired"
                                        [binary]="true"
                                        [disabled]="isReadOnly"
                                    />
                                    <label class=" font-medium text-gray-700">
                                        Sampling Required
                                    </label>
                                </div>

                                <div *ngIf="form.get('samplingRequired')?.value" class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Sampling Notes
                                    </label>
                                    <textarea
                                        pTextarea
                                        formControlName="samplingNotes"
                                        placeholder="Notes about sampling requirements and procedures"
                                        rows="3"
                                        class="w-full"
                                        [readonly]="isReadOnly">
                                    </textarea>
                                </div>

                                <div class="flex items-center gap-3">
                                    <p-checkbox 
                                        formControlName="packagingInspectionByQnc"
                                        [binary]="true"
                                        [disabled]="isReadOnly"
                                    />
                                    <label class=" font-medium text-gray-700">
                                        Packaging Inspection Performed by Q&C
                                    </label>
                                </div>

                                <div class="flex items-center gap-3">
                                    <p-checkbox 
                                        formControlName="testSampleRequiresDatalogger"
                                        [binary]="true"
                                        [disabled]="isReadOnly"
                                    />
                                    <label class=" font-medium text-gray-700">
                                        Test Sample Requires Data Logger
                                    </label>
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
                                            <label class="block  font-medium text-gray-700 mb-1">
                                                To Email
                                            </label>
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
                                            <label class="block  font-medium text-gray-700 mb-1">
                                                CC Emails
                                            </label>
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
                                            <label class="block  font-medium text-gray-700 mb-1">
                                                To Email
                                            </label>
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
                                            <label class="block  font-medium text-gray-700 mb-1">
                                                CC Emails
                                            </label>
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
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Assessment Notes
                                    </label>
                                    <textarea
                                        pTextarea
                                        formControlName="assessmentNotes"
                                        placeholder="General notes on disposition/assessment process"
                                        rows="3"
                                        class="w-full"
                                        [readonly]="isReadOnly">
                                    </textarea>
                                </div>

                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        General Notes
                                    </label>
                                    <textarea
                                        pTextarea
                                        formControlName="notes"
                                        placeholder="General disposition process notes"
                                        rows="3"
                                        class="w-full"
                                        [readonly]="isReadOnly">
                                    </textarea>
                                </div>
                            </div>
                        </div>
                    </form>
        </div>
    `,
    styles: [`
        .form-field > * + * {
            margin-top: 0.25rem;
        }
        
        .error-message {
            color: #f43f5e;
            font-size: 0.75rem;
            margin-top: 0.25rem;
        }
    `]
})
export class DispositionProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.DISPOSITION_PROCESS;

    createForm(): FormGroup {
        return this.fb.group({
            productId: ['', [Validators.required]],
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
            notes: ['']
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
        
        if (!this.initialData?.releaseNotificationFormat) {
            this.form.patchValue({
                releaseNotificationFormat: 'Release Notification: {ProductName}'
            });
        }
    }
} 
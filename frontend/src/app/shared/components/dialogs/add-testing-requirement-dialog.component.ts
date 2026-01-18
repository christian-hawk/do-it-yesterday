import { CommonModule } from '@angular/common';
import { Component, EventEmitter, OnInit, Output, Input, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogBaseComponent } from '@/app/core/components';
import { OrganizationSelectorComponent } from '../entity-selection/organization-selector.component';
import { OrganizationResponseDto } from '@qc/shared/dto';
import { Button } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { CalendarModule } from 'primeng/calendar';
import { ProductTestingRequirementsResponseDto } from '@/app/core/services/product-testing-requirements.service';

export interface TestingRequirementData {
    id?: string;
    testMethod: string;
    testDescription?: string;
    testSpecifications?: string;
    isRequired: boolean;
    frequency: string;
    testingOrganizationId?: string;
    uicRequired: boolean;
    uicExemptReason?: string;
    uiCertExpiryDate?: Date;
    certificateValidationDate?: Date;
    testRevision?: string;
    testValidation?: string;
    testValidationApprovalDate?: Date;
    exemptionNotes?: string;
    comments?: string;
}

@Component({
    selector: 'qc-add-testing-requirement-dialog',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        OrganizationSelectorComponent,
        Button,
        InputTextModule,
        TextareaModule,
        CheckboxModule,
        CalendarModule,
    ],
    template: `
        <div class="w-[600px] max-w-[90vw] bg-white rounded-lg shadow-2xl" style="overflow: visible;">
            <div class="flex justify-between items-center p-6 border-b border-gray-200">
                <h2 class="text-xl font-semibold text-gray-900">
                    {{ isEditMode ? 'Edit Testing Requirement' : 'Testing Requirement' }}
                </h2>
                <button type="button" class="p-2 hover:bg-gray-100 rounded-lg" (click)="close()">
                    <i class="pi pi-times text-gray-400"></i>
                </button>
            </div>

            <div class="p-6">
                <form [formGroup]="testingRequirementForm" class="space-y-4">
                    <div>
                        <label class="block mb-2">Test Method *</label>
                        <input
                            pInputText
                            formControlName="testMethod"
                            placeholder="e.g. WSM#4"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block mb-2">Test Description</label>
                        <textarea
                            pTextarea
                            formControlName="testDescription"
                            placeholder="e.g. Appearance"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>

                    <div>
                        <label class="block mb-2">Test Specifications</label>
                        <textarea
                            pTextarea
                            formControlName="testSpecifications"
                            placeholder="e.g. As per finished product specification"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>

                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block mb-2">Is Required</label>
                            <p-checkbox formControlName="isRequired" binary="true" />
                        </div>
                        <div>
                            <label class="block mb-2">UIC Required</label>
                            <p-checkbox formControlName="uicRequired" binary="true" />
                        </div>
                    </div>

                    <div>
                        <label class="block mb-2">Frequency</label>
                        <input
                            pInputText
                            formControlName="frequency"
                            placeholder="e.g. Annually for first lot"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block mb-2">Testing Organization</label>
                        <qc-organization-selector
                            label=""
                            [required]="false"
                            [useTaggedDisplay]="true"
                            [initialValue]="selectedTestingOrganization || null"
                            (organizationSelected)="onTestingOrganizationSelected($event)"
                            (organizationCleared)="onTestingOrganizationCleared()"
                        />
                    </div>

                    <div>
                        <label class="block mb-2">UIC Exempt Reason</label>
                        <textarea
                            pTextarea
                            formControlName="uicExemptReason"
                            placeholder="Reason for UIC exemption"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>

                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block mb-2">UI Cert Expiry Date</label>
                            <p-calendar
                                formControlName="uiCertExpiryDate"
                                dateFormat="yy-mm-dd"
                                [showIcon]="true"
                                styleClass="w-full"
                            />
                        </div>
                        <div>
                            <label class="block mb-2">Certificate Validation Date</label>
                            <p-calendar
                                formControlName="certificateValidationDate"
                                dateFormat="yy-mm-dd"
                                [showIcon]="true"
                                styleClass="w-full"
                            />
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block mb-2">Test Revision</label>
                            <input
                                pInputText
                                formControlName="testRevision"
                                placeholder="e.g. Rev A"
                                class="w-full"
                            />
                        </div>
                        <div>
                            <label class="block mb-2">Test Validation</label>
                            <input
                                pInputText
                                formControlName="testValidation"
                                placeholder="e.g. Validated"
                                class="w-full"
                            />
                        </div>
                    </div>

                    <div>
                        <label class="block mb-2">Test Validation Approval Date</label>
                        <p-calendar
                            formControlName="testValidationApprovalDate"
                            dateFormat="yy-mm-dd"
                            [showIcon]="true"
                            styleClass="w-full"
                        />
                    </div>

                    <div>
                        <label class="block mb-2">Exemption Notes</label>
                        <textarea
                            pTextarea
                            formControlName="exemptionNotes"
                            placeholder="Notes on exemptions"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>

                    <div>
                        <label class="block mb-2">Comments</label>
                        <textarea
                            pTextarea
                            formControlName="comments"
                            placeholder="Additional comments"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>
                </form>
            </div>

            <div class="flex justify-end gap-2 p-6 border-t border-gray-200">
                <p-button label="Cancel" severity="secondary" variant="outlined" (onClick)="close()" />
                <p-button
                    label="Save"
                    severity="primary"
                    (onClick)="save()"
                    [disabled]="!testingRequirementForm.valid"
                />
            </div>
        </div>
    `,
    styles: [
        `
            :host ::ng-deep .p-calendar {
                z-index: 9999;
            }
            :host ::ng-deep .p-dropdown-panel {
                z-index: 9999;
            }
            :host ::ng-deep .p-calendar-panel {
                position: absolute !important;
                z-index: 10000 !important;
                top: auto !important;
                left: auto !important;
            }
            :host ::ng-deep .p-calendar-panel {
                position: absolute !important;
                z-index: 10000 !important;
                top: auto !important;
                left: auto !important;
            }
        `,
    ],
})
export class AddTestingRequirementDialogComponent extends DialogBaseComponent implements OnInit {
    @Input() initialData: ProductTestingRequirementsResponseDto | null = null;
    @Output() testingRequirementAdded = new EventEmitter<TestingRequirementData>();

    private fb = inject(FormBuilder);

    testingRequirementForm!: FormGroup;
    selectedTestingOrganization: OrganizationResponseDto | null = null;

    get isEditMode(): boolean {
        return !!this.initialData;
    }

    constructor() {
        super();
    }

    ngOnInit(): void {
        this.initForm();
        if (this.initialData) {
            this.loadInitialData();
        }
    }

    private initForm(): void {
        this.testingRequirementForm = this.fb.group({
            testMethod: ['', [Validators.required]],
            testDescription: [''],
            testSpecifications: [''],
            isRequired: [true],
            frequency: [''],
            testingOrganizationId: [''],
            uicRequired: [false],
            uicExemptReason: [''],
            uiCertExpiryDate: [''],
            certificateValidationDate: [''],
            testRevision: [''],
            testValidation: [''],
            testValidationApprovalDate: [''],
            exemptionNotes: [''],
            comments: [''],
        });
    }

    onTestingOrganizationSelected(organization: OrganizationResponseDto): void {
        this.selectedTestingOrganization = organization;
        this.testingRequirementForm.get('testingOrganizationId')?.setValue(organization.id);
    }

    onTestingOrganizationCleared(): void {
        this.selectedTestingOrganization = null;
        this.testingRequirementForm.get('testingOrganizationId')?.setValue(null);
    }

    private loadInitialData(): void {
        if (this.initialData) {
            this.testingRequirementForm.patchValue({
                testMethod: this.initialData.testMethod,
                testDescription: this.initialData.testDescription,
                testSpecifications: this.initialData.testSpecifications,
                isRequired: this.initialData.isRequired,
                frequency: this.initialData.frequency,
                testingOrganizationId: this.initialData.testingOrganizationId,
                uicRequired: this.initialData.uicRequired,
                uicExemptReason: this.initialData.uicExemptReason,
                uiCertExpiryDate: this.initialData.uiCertExpiryDate,
                certificateValidationDate: this.initialData.certificateValidationDate,
                testRevision: this.initialData.testRevision,
                testValidation: this.initialData.testValidation,
                testValidationApprovalDate: this.initialData.testValidationApprovalDate,
                exemptionNotes: this.initialData.exemptionNotes,
                comments: this.initialData.comments,
            });

            if (this.initialData.testingOrganizationId) {
                this.selectedTestingOrganization = {
                    id: this.initialData.testingOrganizationId,
                } as OrganizationResponseDto;
            }
        }
    }

    save(): void {
        if (this.testingRequirementForm.valid) {
            const formValue = this.testingRequirementForm.value;
            const data: TestingRequirementData = {
                id: this.initialData?.id,
                testMethod: formValue.testMethod,
                testDescription: formValue.testDescription,
                testSpecifications: formValue.testSpecifications,
                isRequired: formValue.isRequired ?? true,
                frequency: formValue.frequency,
                testingOrganizationId: formValue.testingOrganizationId,
                uicRequired: formValue.uicRequired ?? false,
                uicExemptReason: formValue.uicExemptReason,
                uiCertExpiryDate: formValue.uiCertExpiryDate,
                certificateValidationDate: formValue.certificateValidationDate,
                testRevision: formValue.testRevision,
                testValidation: formValue.testValidation,
                testValidationApprovalDate: formValue.testValidationApprovalDate,
                exemptionNotes: formValue.exemptionNotes,
                comments: formValue.comments,
            };

            this.testingRequirementAdded.emit(data);
            this.close(true);
        }
    }
}

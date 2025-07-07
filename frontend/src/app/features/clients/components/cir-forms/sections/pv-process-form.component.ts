import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { OrganizationSelectorComponent } from '../../../../../shared/components/entity-selection';

interface PvProcessConfig {
    aeAssessmentOrganizationId: string;
    aeReportingEmail: string;
    pmsOrganizationId: string;
    pmsEmail: string;
    literatureSearchOrganizationId: string;
    notes: string;
}

@Component({
    selector: 'qc-pv-process-form',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, TextareaModule, OrganizationSelectorComponent],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <!-- AE Assessment Configuration -->
                <div class="border-b pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Adverse Event (AE) Assessment</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <qc-organization-selector
                            label="AE Assessment Organization"
                            [disabled]="isReadOnly"
                            [initialValue]="getInitialAeOrganization()"
                            (organizationSelected)="onAeOrganizationSelected($event)"
                            (organizationCleared)="onAeOrganizationCleared()"
                        />

                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1"> AE Reporting Email </label>
                            <input
                                pInputText
                                formControlName="aeReportingEmail"
                                type="email"
                                placeholder="ae.reports@example.com"
                                class="w-full"
                                [class.ng-invalid]="hasFieldError('aeReportingEmail')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('aeReportingEmail')" class="error-message">
                                {{ getFieldError('aeReportingEmail') }}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- PMS Configuration -->
                <div class="border-b pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Post-Market Surveillance (PMS)</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <qc-organization-selector
                            label="PMS Organization"
                            [disabled]="isReadOnly"
                            [initialValue]="getInitialPmsOrganization()"
                            (organizationSelected)="onPmsOrganizationSelected($event)"
                            (organizationCleared)="onPmsOrganizationCleared()"
                        />

                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1"> PMS Email </label>
                            <input
                                pInputText
                                formControlName="pmsEmail"
                                type="email"
                                placeholder="pms@example.com"
                                class="w-full"
                                [class.ng-invalid]="hasFieldError('pmsEmail')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('pmsEmail')" class="error-message">
                                {{ getFieldError('pmsEmail') }}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Literature Search Configuration -->
                <div class="border-b pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Literature Search</h4>

                    <qc-organization-selector
                        label="Literature Search Organization"
                        [disabled]="isReadOnly"
                        [initialValue]="getInitialLiteratureOrganization()"
                        (organizationSelected)="onLiteratureOrganizationSelected($event)"
                        (organizationCleared)="onLiteratureOrganizationCleared()"
                    />
                </div>

                <!-- Notes -->
                <div class="form-field">
                    <label class="block  font-medium text-gray-700 mb-1"> Process Notes </label>
                    <textarea
                        pTextarea
                        formControlName="notes"
                        placeholder="Additional notes about the pharmacovigilance process (e.g., 'Q&C not involved for AE assessment')"
                        rows="4"
                        class="w-full"
                        [readonly]="isReadOnly"
                    >
                    </textarea>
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
export class PvProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.PV_PROCESS;

    createForm(): FormGroup {
        return this.fb.group({
            aeAssessmentOrganizationId: [''],
            aeReportingEmail: ['', [Validators.email]],
            pmsOrganizationId: [''],
            pmsEmail: ['', [Validators.email]],
            literatureSearchOrganizationId: [''],
            notes: [''],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }

    // AE Assessment Organization methods
    getInitialAeOrganization(): any {
        const organizationId = this.initialData?.aeAssessmentOrganizationId;
        if (organizationId && this.initialData?.aeAssessmentOrganization) {
            return {
                id: organizationId,
                organizationName: this.initialData.aeAssessmentOrganization.organizationName,
                organizationType: this.initialData.aeAssessmentOrganization.organizationType,
            };
        }
        return null;
    }

    onAeOrganizationSelected(organization: any): void {
        this.form.patchValue({
            aeAssessmentOrganizationId: organization.id,
        });
        this.formChange.emit(this.form.value);
    }

    onAeOrganizationCleared(): void {
        this.form.patchValue({
            aeAssessmentOrganizationId: '',
        });
        this.formChange.emit(this.form.value);
    }

    // PMS Organization methods
    getInitialPmsOrganization(): any {
        const organizationId = this.initialData?.pmsOrganizationId;
        if (organizationId && this.initialData?.pmsOrganization) {
            return {
                id: organizationId,
                organizationName: this.initialData.pmsOrganization.organizationName,
                organizationType: this.initialData.pmsOrganization.organizationType,
            };
        }
        return null;
    }

    onPmsOrganizationSelected(organization: any): void {
        this.form.patchValue({
            pmsOrganizationId: organization.id,
        });
        this.formChange.emit(this.form.value);
    }

    onPmsOrganizationCleared(): void {
        this.form.patchValue({
            pmsOrganizationId: '',
        });
        this.formChange.emit(this.form.value);
    }

    // Literature Search Organization methods
    getInitialLiteratureOrganization(): any {
        const organizationId = this.initialData?.literatureSearchOrganizationId;
        if (organizationId && this.initialData?.literatureSearchOrganization) {
            return {
                id: organizationId,
                organizationName: this.initialData.literatureSearchOrganization.organizationName,
                organizationType: this.initialData.literatureSearchOrganization.organizationType,
            };
        }
        return null;
    }

    onLiteratureOrganizationSelected(organization: any): void {
        this.form.patchValue({
            literatureSearchOrganizationId: organization.id,
        });
        this.formChange.emit(this.form.value);
    }

    onLiteratureOrganizationCleared(): void {
        this.form.patchValue({
            literatureSearchOrganizationId: '',
        });
        this.formChange.emit(this.form.value);
    }
}

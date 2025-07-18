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
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Adverse Event (AE) Assessment</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <qc-organization-selector
                            label="AE Assessment Organization"
                            [disabled]="isReadOnly"
                            [useInlineForm]="true"
                            [showCreateButton]="true"
                            [initialValue]="initialAeOrganization"
                            (organizationSelected)="onAeOrganizationSelected($event)"
                            (organizationCleared)="onAeOrganizationCleared()"
                            (organizationCreated)="onAeOrganizationSelected($event)"
                        />

                        <div class="form-field">
                            <label class="block text-sm mb-1"> AE Reporting Email </label>
                            <input
                                pInputText
                                formControlName="aeReportingEmail"
                                type="email"
                                placeholder="ae.reports@example.com"
                                class="w-full"
                                [class.border-red-500]="hasFieldError('aeReportingEmail')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('aeReportingEmail')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('aeReportingEmail') }}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- PMS Configuration -->
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Post-Market Surveillance (PMS)</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <qc-organization-selector
                            label="PMS Organization"
                            [disabled]="isReadOnly"
                            [useInlineForm]="true"
                            [showCreateButton]="true"
                            [initialValue]="initialPmsOrganization"
                            (organizationSelected)="onPmsOrganizationSelected($event)"
                            (organizationCleared)="onPmsOrganizationCleared()"
                            (organizationCreated)="onPmsOrganizationSelected($event)"
                        />

                        <div class="form-field">
                            <label class="block text-sm mb-1"> PMS Email </label>
                            <input
                                pInputText
                                formControlName="pmsEmail"
                                type="email"
                                placeholder="pms@example.com"
                                class="w-full"
                                [class.border-red-500]="hasFieldError('pmsEmail')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('pmsEmail')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('pmsEmail') }}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Literature Search Configuration -->
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Literature Search</h4>

                    <qc-organization-selector
                        label="Literature Search Organization"
                        [disabled]="isReadOnly"
                        [useInlineForm]="true"
                        [showCreateButton]="true"
                        [initialValue]="initialLiteratureOrganization"
                        (organizationSelected)="onLiteratureOrganizationSelected($event)"
                        (organizationCleared)="onLiteratureOrganizationCleared()"
                        (organizationCreated)="onLiteratureOrganizationSelected($event)"
                    />
                </div>

                <!-- Notes -->
                <div class="form-field">
                    <label class="block text-sm mb-1"> Process Notes </label>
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
})
export class PvProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.PV_PROCESS;

    createForm(): FormGroup {
        return this.fb.group({
            id: [''],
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

        if (this.initialData) {
            console.log('PV process form initializing with data:', this.initialData);
            this.form.patchValue(this.initialData);
        }
    }

    // AE Assessment Organization getter
    get initialAeOrganization(): any {
        const organizationId = this.initialData?.aeAssessmentOrganizationId;
        if (organizationId) {
            if (this.initialData?.aeAssessmentOrganization) {
                // Full organization object available
                return {
                    id: organizationId,
                    organizationName: this.initialData.aeAssessmentOrganization.organizationName,
                    organizationType: this.initialData.aeAssessmentOrganization.organizationType,
                    address: this.initialData.aeAssessmentOrganization.address,
                };
            } else {
                // Only ID available - organization selector will load it
                return { id: organizationId };
            }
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

    // PMS Organization getter
    get initialPmsOrganization(): any {
        const organizationId = this.initialData?.pmsOrganizationId;
        if (organizationId) {
            if (this.initialData?.pmsOrganization) {
                // Full organization object available
                return {
                    id: organizationId,
                    organizationName: this.initialData.pmsOrganization.organizationName,
                    organizationType: this.initialData.pmsOrganization.organizationType,
                    address: this.initialData.pmsOrganization.address,
                };
            } else {
                // Only ID available - organization selector will load it
                return { id: organizationId };
            }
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

    // Literature Search Organization getter
    get initialLiteratureOrganization(): any {
        const organizationId = this.initialData?.literatureSearchOrganizationId;
        if (organizationId) {
            if (this.initialData?.literatureSearchOrganization) {
                // Full organization object available
                return {
                    id: organizationId,
                    organizationName: this.initialData.literatureSearchOrganization.organizationName,
                    organizationType: this.initialData.literatureSearchOrganization.organizationType,
                    address: this.initialData.literatureSearchOrganization.address,
                };
            } else {
                // Only ID available - organization selector will load it
                return { id: organizationId };
            }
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

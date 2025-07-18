import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';

import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { OrganizationSelectorComponent } from '../../../../../shared/components/entity-selection';

interface ComplaintsProcessConfig {
    intakeReportOrganizationId: string;
    intakeReportEmail: string;
    intakeReportPhone: string;
    firstProvidedToEmail: string;
    qncReceivesFromEmail: string;
    qncSendsToEmail: string;
    reconciliationRequired: boolean;
    reconciliationFrequency: string;
    investigationReportFrom: string;
    notes: string;
}

@Component({
    selector: 'qc-complaints-process-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        DropdownModule,
        CheckboxModule,
        TextareaModule,
        OrganizationSelectorComponent,
    ],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <div class="border-b border-b-gray-200 pb-6">
                    <div class="space-y-4">
                        <qc-organization-selector
                            label="Intake Report Organization"
                            [disabled]="isReadOnly"
                            [useTaggedDisplay]="true"
                            [useInlineForm]="true"
                            [showCreateButton]="true"
                            [initialValue]="initialOrganization"
                            (organizationSelected)="onOrganizationSelected($event)"
                            (organizationCleared)="onOrganizationCleared()"
                            (organizationCreated)="onOrganizationCreated($event)"
                        />

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mt-3">
                            <div class="form-field">
                                <label class="block text-sm mb-1"> Intake Report Email </label>
                                <input
                                    pInputText
                                    formControlName="intakeReportEmail"
                                    type="email"
                                    placeholder="intake@example.com"
                                    class="w-full"
                                    [class.border-red-500]="hasFieldError('intakeReportEmail')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('intakeReportEmail')" class="text-rose-500 text-sm mt-1">
                                    {{ getFieldError('intakeReportEmail') }}
                                </div>
                            </div>

                            <div class="form-field">
                                <label class="block text-sm mb-1"> Intake Report Phone </label>
                                <input
                                    pInputText
                                    formControlName="intakeReportPhone"
                                    placeholder="+1 800 520 5568"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <div class="space-y-4">
                        <div class="form-field">
                            <label class="block text-sm mb-1"> First Provided To Email </label>
                            <input
                                pInputText
                                formControlName="firstProvidedToEmail"
                                type="email"
                                placeholder="first@example.com"
                                class="w-full"
                                [class.border-red-500]="hasFieldError('firstProvidedToEmail')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('firstProvidedToEmail')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('firstProvidedToEmail') }}
                            </div>
                            <div class="text-xs text-gray-500 mt-1">Email where intake is first sent</div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div class="form-field">
                                <label class="block text-sm mb-1"> Q&C Receives From Email </label>
                                <input
                                    pInputText
                                    formControlName="qncReceivesFromEmail"
                                    type="email"
                                    placeholder="qnc.receives@example.com"
                                    class="w-full"
                                    [class.border-red-500]="hasFieldError('qncReceivesFromEmail')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('qncReceivesFromEmail')" class="text-rose-500 text-sm mt-1">
                                    {{ getFieldError('qncReceivesFromEmail') }}
                                </div>
                            </div>

                            <div class="form-field">
                                <label class="block text-sm mb-1"> Q&C Sends To Email </label>
                                <input
                                    pInputText
                                    formControlName="qncSendsToEmail"
                                    type="email"
                                    placeholder="qnc.sends@example.com"
                                    class="w-full"
                                    [class.border-red-500]="hasFieldError('qncSendsToEmail')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('qncSendsToEmail')" class="text-rose-500 text-sm mt-1">
                                    {{ getFieldError('qncSendsToEmail') }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <div class="space-y-4">
                        <div class="flex items-center gap-3">
                            <p-checkbox formControlName="reconciliationRequired" [binary]="true" />
                            <label class=" "> Reconciliation Check Required </label>
                        </div>

                        <div *ngIf="form.get('reconciliationRequired')?.value" class="form-field">
                            <label class="block text-sm mb-1"> Reconciliation Frequency </label>
                            <p-dropdown
                                formControlName="reconciliationFrequency"
                                [options]="reconciliationFrequencyOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Select frequency"
                                styleClass="w-full"
                            />
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <div class="form-field">
                        <label class="block text-sm mb-1"> Investigation Report From </label>
                        <input
                            pInputText
                            formControlName="investigationReportFrom"
                            placeholder="e.g., Jazz, Client, Third Party"
                            class="w-full"
                            [readonly]="isReadOnly"
                        />
                        <div class="text-xs text-gray-500 mt-1">Entity providing investigation report</div>
                    </div>
                </div>

                <!-- Notes -->
                <div class="form-field">
                    <label class="block text-sm mb-1"> Process Notes </label>
                    <textarea
                        pTextarea
                        formControlName="notes"
                        placeholder="Additional notes about the complaints process (e.g., 'Eversana reports received through iEnvision system')"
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
export class ComplaintsProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.COMPLAINTS_PROCESS;

    reconciliationFrequencyOptions = [
        { label: 'Weekly', value: 'WEEKLY' },
        { label: 'Monthly', value: 'MONTHLY' },
        { label: 'Quarterly', value: 'QUARTERLY' },
        { label: 'Annually', value: 'ANNUALLY' },
    ];

    createForm(): FormGroup {
        return this.fb.group({
            intakeReportOrganizationId: [''],
            id: [''],
            intakeReportEmail: ['', [Validators.email]],
            intakeReportPhone: [''],
            firstProvidedToEmail: ['', [Validators.email]],
            qncReceivesFromEmail: ['', [Validators.email]],
            qncSendsToEmail: ['', [Validators.email]],
            reconciliationRequired: [false],
            reconciliationFrequency: [''],
            investigationReportFrom: [''],
            notes: [''],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();

        if (this.initialData) {
            this.form.patchValue(this.initialData);
        }
    }

    private cachedInitialOrganization: any = null;
    private lastInitialDataHash: string = '';

    // Use getter instead of method to avoid constant calls from template
    get initialOrganization(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedOrganization();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialOrganization;
    }

    private refreshCachedOrganization(): void {
        if (this.initialData?.intakeReportOrganizationId) {
            this.cachedInitialOrganization = {
                id: this.initialData.intakeReportOrganizationId,
                organizationName: this.initialData.intakeReportOrganizationName || '',
            };
        } else {
            this.cachedInitialOrganization = null;
        }
    }

    private getInitialDataHash(): string {
        if (!this.initialData) return '';
        return JSON.stringify({
            intakeReportOrganizationId: this.initialData.intakeReportOrganizationId,
            intakeReportOrganizationName: this.initialData.intakeReportOrganizationName,
        });
    }

    onOrganizationSelected(organization: any): void {
        this.form.patchValue({
            intakeReportOrganizationId: organization.id,
        });
        this.formChange.emit(this.form.value);
    }

    onOrganizationCleared(): void {
        this.form.patchValue({
            intakeReportOrganizationId: '',
        });
        this.formChange.emit(this.form.value);
    }

    onOrganizationCreated(organization: any): void {
        this.form.patchValue({
            intakeReportOrganizationId: organization.id,
        });
        this.formChange.emit(this.form.value);
    }
}

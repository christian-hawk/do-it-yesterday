import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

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
        TextareaModule
    ],
    template: `
        <div class="space-y-6">
                    <form [formGroup]="form" class="space-y-6">
                        <!-- Intake Configuration -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Intake Configuration</h4>
                            
                            <div class="space-y-4">
                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Intake Report Organization
                                    </label>
                                    <input
                                        pInputText
                                        formControlName="intakeReportOrganizationId"
                                        placeholder="Organization ID responsible for intake reports"
                                        class="w-full"
                                        [readonly]="isReadOnly"
                                    />
                                    <div class="text-xs text-gray-500 mt-1">
                                        This will be linked to organizations when they are created
                                    </div>
                                </div>

                                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div class="form-field">
                                        <label class="block  font-medium text-gray-700 mb-1">
                                            Intake Report Email
                                        </label>
                                        <input
                                            pInputText
                                            formControlName="intakeReportEmail"
                                            type="email"
                                            placeholder="intake@example.com"
                                            class="w-full"
                                            [class.ng-invalid]="hasFieldError('intakeReportEmail')"
                                            [readonly]="isReadOnly"
                                        />
                                        <div *ngIf="getFieldError('intakeReportEmail')" class="error-message">
                                            {{ getFieldError('intakeReportEmail') }}
                                        </div>
                                    </div>

                                    <div class="form-field">
                                        <label class="block  font-medium text-gray-700 mb-1">
                                            Intake Report Phone
                                        </label>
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

                        <!-- Email Flow Configuration -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Email Flow Configuration</h4>
                            
                            <div class="space-y-4">
                                <div class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        First Provided To Email
                                    </label>
                                    <input
                                        pInputText
                                        formControlName="firstProvidedToEmail"
                                        type="email"
                                        placeholder="first@example.com"
                                        class="w-full"
                                        [class.ng-invalid]="hasFieldError('firstProvidedToEmail')"
                                        [readonly]="isReadOnly"
                                    />
                                    <div *ngIf="getFieldError('firstProvidedToEmail')" class="error-message">
                                        {{ getFieldError('firstProvidedToEmail') }}
                                    </div>
                                    <div class="text-xs text-gray-500 mt-1">
                                        Email where intake is first sent
                                    </div>
                                </div>

                                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div class="form-field">
                                        <label class="block  font-medium text-gray-700 mb-1">
                                            Q&C Receives From Email
                                        </label>
                                        <input
                                            pInputText
                                            formControlName="qncReceivesFromEmail"
                                            type="email"
                                            placeholder="qnc.receives@example.com"
                                            class="w-full"
                                            [class.ng-invalid]="hasFieldError('qncReceivesFromEmail')"
                                            [readonly]="isReadOnly"
                                        />
                                        <div *ngIf="getFieldError('qncReceivesFromEmail')" class="error-message">
                                            {{ getFieldError('qncReceivesFromEmail') }}
                                        </div>
                                    </div>

                                    <div class="form-field">
                                        <label class="block  font-medium text-gray-700 mb-1">
                                            Q&C Sends To Email
                                        </label>
                                        <input
                                            pInputText
                                            formControlName="qncSendsToEmail"
                                            type="email"
                                            placeholder="qnc.sends@example.com"
                                            class="w-full"
                                            [class.ng-invalid]="hasFieldError('qncSendsToEmail')"
                                            [readonly]="isReadOnly"
                                        />
                                        <div *ngIf="getFieldError('qncSendsToEmail')" class="error-message">
                                            {{ getFieldError('qncSendsToEmail') }}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Reconciliation Configuration -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Reconciliation Configuration</h4>
                            
                            <div class="space-y-4">
                                <div class="flex items-center gap-3">
                                    <p-checkbox 
                                        formControlName="reconciliationRequired"
                                        [binary]="true"
                                        [disabled]="isReadOnly"
                                    />
                                    <label class=" font-medium text-gray-700">
                                        Reconciliation Check Required
                                    </label>
                                </div>

                                <div *ngIf="form.get('reconciliationRequired')?.value" class="form-field">
                                    <label class="block  font-medium text-gray-700 mb-1">
                                        Reconciliation Frequency
                                    </label>
                                    <p-dropdown
                                        formControlName="reconciliationFrequency"
                                        [options]="reconciliationFrequencyOptions"
                                        optionLabel="label"
                                        optionValue="value"
                                        placeholder="Select frequency"
                                        styleClass="w-full"
                                        [disabled]="isReadOnly"
                                    />
                                </div>
                            </div>
                        </div>

                        <!-- Investigation Configuration -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Investigation Configuration</h4>
                            
                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1">
                                    Investigation Report From
                                </label>
                                <input
                                    pInputText
                                    formControlName="investigationReportFrom"
                                    placeholder="e.g., Jazz, Client, Third Party"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                                <div class="text-xs text-gray-500 mt-1">
                                    Entity providing investigation report
                                </div>
                            </div>
                        </div>
                        

                        <!-- Notes -->
                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1">
                                Process Notes
                            </label>
                            <textarea
                                pTextarea
                                formControlName="notes"
                                placeholder="Additional notes about the complaints process (e.g., 'Eversana reports received through iEnvision system')"
                                rows="4"
                                class="w-full"
                                [readonly]="isReadOnly">
                            </textarea>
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

        :host ::ng-deep .p-dropdown {
            width: 100%;
        }
    `]
})
export class ComplaintsProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.COMPLAINTS_PROCESS;

    reconciliationFrequencyOptions = [
        { label: 'Weekly', value: 'WEEKLY' },
        { label: 'Monthly', value: 'MONTHLY' },
        { label: 'Quarterly', value: 'QUARTERLY' },
        { label: 'Annually', value: 'ANNUALLY' }
    ];

    createForm(): FormGroup {
        return this.fb.group({
            intakeReportOrganizationId: [''],
            intakeReportEmail: ['', [Validators.email]],
            intakeReportPhone: [''],
            firstProvidedToEmail: ['', [Validators.email]],
            qncReceivesFromEmail: ['', [Validators.email]],
            qncSendsToEmail: ['', [Validators.email]],
            reconciliationRequired: [false],
            reconciliationFrequency: [''],
            investigationReportFrom: [''],
            notes: ['']
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 
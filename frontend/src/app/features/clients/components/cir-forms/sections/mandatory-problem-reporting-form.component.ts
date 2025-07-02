import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

@Component({
    selector: 'qc-mandatory-problem-reporting-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule
    ],
    template: `
        <div class="space-y-6">
                    <form [formGroup]="form" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Assessment Organization
                                </label>
                                <input
                                    pInputText
                                    formControlName="assessmentOrganization"
                                    placeholder="Jazz Pharmaceuticals"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Assessment Email
                                </label>
                                <input
                                    pInputText
                                    formControlName="assessmentEmail"
                                    placeholder="assessment@client.com"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Reporting to HC Organization
                                </label>
                                <input
                                    pInputText
                                    formControlName="reportingToHCOrganization"
                                    placeholder="Q&C"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Reporting to HC Email
                                </label>
                                <input
                                    pInputText
                                    formControlName="reportingToHCEmail"
                                    placeholder="hc.reports@qccompany.com"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                            <div class="md:col-span-2">
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Notes
                                </label>
                                <textarea
                                    pTextarea
                                    formControlName="notes"
                                    placeholder="Additional reporting notes"
                                    rows="2"
                                    class="w-full"
                                    [readonly]="isReadOnly">
                                </textarea>
                            </div>
                        </div>
                    </form>
        </div>
    `,
    styles: [`
        .form-field > * + * {
            margin-top: 0.25rem;
        }
        
        
    `]
})
export class MandatoryProblemReportingFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.MANDATORY_PROBLEM_REPORTING;

    createForm(): FormGroup {
        return this.fb.group({
            assessmentOrganization: ['', [Validators.maxLength(255)]],
            assessmentEmail: ['', [Validators.email, Validators.maxLength(255)]],
            reportingToHCOrganization: ['', [Validators.maxLength(255)]],
            reportingToHCEmail: ['', [Validators.email, Validators.maxLength(255)]],
            notes: ['', [Validators.maxLength(1000)]]
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 
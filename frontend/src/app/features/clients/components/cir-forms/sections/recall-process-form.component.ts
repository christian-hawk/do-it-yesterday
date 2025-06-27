import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

@Component({
    selector: 'qc-recall-process-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule,
        CheckboxModule
    ],
    template: `
        <div class="space-y-6">
                    <form [formGroup]="form" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Emergency Contact 1 Name
                                </label>
                                <input
                                    pInputText
                                    formControlName="emergencyContact1Name"
                                    placeholder="John Smith"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Emergency Contact 1 Email
                                </label>
                                <input
                                    pInputText
                                    formControlName="emergencyContact1Email"
                                    placeholder="john.smith@client.com"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Emergency Contact 2 Name
                                </label>
                                <input
                                    pInputText
                                    formControlName="emergencyContact2Name"
                                    placeholder="Jane Doe"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Emergency Contact 2 Email
                                </label>
                                <input
                                    pInputText
                                    formControlName="emergencyContact2Email"
                                    placeholder="jane.doe@client.com"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Reporting to HC Name
                                </label>
                                <input
                                    pInputText
                                    formControlName="reportingToHCName"
                                    placeholder="Q&C Representative"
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
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Follow-up to HC Name
                                </label>
                                <input
                                    pInputText
                                    formControlName="followUpToHCName"
                                    placeholder="Follow-up Contact"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Follow-up to HC Email
                                </label>
                                <input
                                    pInputText
                                    formControlName="followUpToHCEmail"
                                    placeholder="followup@qccompany.com"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                        </div>

                        <div>
                            <label class="block  font-medium text-gray-700 mb-4">
                                Quality Management System
                            </label>
                            <div class="flex gap-4">
                                <div class="flex items-center gap-2">
                                    <p-checkbox
                                        formControlName="hasOwnQMS"
                                        [binary]="true"
                                        [disabled]="isReadOnly"
                                    />
                                    <label class="">Has their own Quality Management System</label>
                                </div>
                                <div class="flex items-center gap-2">
                                    <p-checkbox
                                        formControlName="usesQnCQMS"
                                        [binary]="true"
                                        [disabled]="isReadOnly"
                                    />
                                    <label class="">Uses Q&C's Quality Management System</label>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label class="block  font-medium text-gray-700 mb-2">
                                SOP Numbers
                            </label>
                            <input
                                pInputText
                                formControlName="sopNumbers"
                                placeholder="JV-QDOC-100123, JV-QDOC-100124"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                        </div>

                        <div>
                            <label class="block  font-medium text-gray-700 mb-2">
                                Notes
                            </label>
                            <textarea
                                pTextarea
                                formControlName="notes"
                                placeholder="Emergency contact procedures and additional notes"
                                rows="3"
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
        
        
    `]
})
export class RecallProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.RECALL_PROCESS;

    createForm(): FormGroup {
        return this.fb.group({
            emergencyContact1Name: ['', [Validators.maxLength(255)]],
            emergencyContact1Email: ['', [Validators.email, Validators.maxLength(255)]],
            emergencyContact2Name: ['', [Validators.maxLength(255)]],
            emergencyContact2Email: ['', [Validators.email, Validators.maxLength(255)]],
            reportingToHCName: ['', [Validators.maxLength(255)]],
            reportingToHCEmail: ['', [Validators.email, Validators.maxLength(255)]],
            followUpToHCName: ['', [Validators.maxLength(255)]],
            followUpToHCEmail: ['', [Validators.email, Validators.maxLength(255)]],
            hasOwnQMS: [false],
            usesQnCQMS: [false],
            sopNumbers: ['', [Validators.maxLength(500)]],
            notes: ['', [Validators.maxLength(1000)]]
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 
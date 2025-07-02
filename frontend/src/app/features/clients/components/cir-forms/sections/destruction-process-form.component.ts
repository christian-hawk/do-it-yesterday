import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

@Component({
    selector: 'qc-destruction-process-form',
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
                            <div class="md:col-span-2">
                                <label class="block  font-medium text-gray-700 mb-4">
                                    Approval Requirements
                                </label>
                                <div class="flex gap-4 mb-4">
                                    <div class="flex items-center gap-2">
                                        <p-checkbox
                                            formControlName="approvedByQnCOnly"
                                            [binary]="true"
                                            [disabled]="isReadOnly"
                                        />
                                        <label class="">Approved by Q&C Only</label>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <p-checkbox
                                            formControlName="approvedByQnCAndClient"
                                            [binary]="true"
                                            [disabled]="isReadOnly"
                                        />
                                        <label class="">Approved by Q&C and Client</label>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <p-checkbox
                                            formControlName="certificateOfDestructionReq"
                                            [binary]="true"
                                            [disabled]="isReadOnly"
                                        />
                                        <label class="">Certificate of Destruction Required</label>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Warehouse Damage Report Reference
                                </label>
                                <input
                                    pInputText
                                    formControlName="warehouseDamageReportRef"
                                    placeholder="Damage Report Form v1.2"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Product on Hold Report Details
                                </label>
                                <input
                                    pInputText
                                    formControlName="productOnHoldReportDetails"
                                    placeholder="Hold Report Format"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Short-Dated Report Details
                                </label>
                                <input
                                    pInputText
                                    formControlName="shortDatedReportDetails"
                                    placeholder="Short-Dated Report Format"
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
                                    placeholder="Destruction process notes"
                                    rows="3"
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
export class DestructionProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.DESTRUCTION_PROCESS;

    createForm(): FormGroup {
        return this.fb.group({
            approvedByQnCOnly: [false],
            approvedByQnCAndClient: [false],
            certificateOfDestructionReq: [false],
            warehouseDamageReportRef: ['', [Validators.maxLength(255)]],
            productOnHoldReportDetails: ['', [Validators.maxLength(255)]],
            shortDatedReportDetails: ['', [Validators.maxLength(255)]],
            notes: ['', [Validators.maxLength(1000)]]
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 
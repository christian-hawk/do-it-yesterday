import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

@Component({
    selector: 'qc-regulatory-details-form',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, CheckboxModule, TextareaModule],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="md:col-span-2">
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div class="flex items-center gap-2">
                                <p-checkbox
                                    formControlName="qcManagesProductLifeCycle"
                                    inputId="qcManagesProductLifeCycle"
                                    [binary]="true"
                                    [disabled]="isReadOnly"
                                />
                                <label for="qcManagesProductLifeCycle" class="cursor-pointer">
                                    QC Manages Product Life Cycle
                                </label>
                            </div>

                            <div class="flex items-center gap-2">
                                <p-checkbox
                                    formControlName="qcReviewsMasterDocuments"
                                    inputId="qcReviewsMasterDocuments"
                                    [binary]="true"
                                    [disabled]="isReadOnly"
                                />
                                <label for="qcReviewsMasterDocuments" class="cursor-pointer">
                                    QC Reviews Master Documents
                                </label>
                            </div>

                            <div class="flex items-center gap-2">
                                <p-checkbox
                                    formControlName="qcManagesDel"
                                    inputId="qcManagesDel"
                                    [binary]="true"
                                    [disabled]="isReadOnly"
                                />
                                <label for="qcManagesDel" class="cursor-pointer"> QC Manages DEL </label>
                            </div>
                        </div>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block text-sm mb-1"> Comments </label>
                        <textarea
                            pTextarea
                            formControlName="comments"
                            placeholder="Regulatory comments"
                            rows="3"
                            class="w-full"
                            [readonly]="isReadOnly"
                        >
                        </textarea>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block text-sm mb-1"> Notes </label>
                        <textarea
                            pTextarea
                            formControlName="notes"
                            placeholder="Regulatory notes"
                            rows="3"
                            class="w-full"
                            [readonly]="isReadOnly"
                        >
                        </textarea>
                    </div>
                </div>
            </form>
        </div>
    `,
})
export class RegulatoryDetailsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.REGULATORY_DETAILS;

    createForm(): FormGroup {
        return this.fb.group({
            id: [null],
            qcManagesProductLifeCycle: [false],
            qcReviewsMasterDocuments: [false],
            qcManagesDel: [false],
            comments: [''],
            notes: [''],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
}

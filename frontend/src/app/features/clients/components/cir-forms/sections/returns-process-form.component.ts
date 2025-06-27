import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

@Component({
    selector: 'qc-returns-process-form',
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
                                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                    <div class="flex items-center gap-2">
                                        <p-checkbox
                                            formControlName="noReturnPolicyForSterile"
                                            [binary]="true"
                                            [disabled]="isReadOnly"
                                        />
                                        <label class="">No Return Policy for Sterile Products</label>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <p-checkbox
                                            formControlName="allowReturnToStock"
                                            [binary]="true"
                                            [disabled]="isReadOnly"
                                        />
                                        <label class="">Allow Return to Stock</label>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <p-checkbox
                                            formControlName="tempExcursionAssociated"
                                            [binary]="true"
                                            [disabled]="isReadOnly"
                                        />
                                        <label class="">Temperature Excursion Associated</label>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <p-checkbox
                                            formControlName="damageExpiredShortDated"
                                            [binary]="true"
                                            [disabled]="isReadOnly"
                                        />
                                        <label class="">Damage/Expired/Short-Dated</label>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Returns Form Used Reference
                                </label>
                                <input
                                    pInputText
                                    formControlName="returnsFormUsedRef"
                                    placeholder="Jazz Returns Form v2.1"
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
                                    placeholder="Returns process notes"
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
export class ReturnsProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.RETURNS_PROCESS;

    createForm(): FormGroup {
        return this.fb.group({
            noReturnPolicyForSterile: [false],
            allowReturnToStock: [false],
            tempExcursionAssociated: [false],
            damageExpiredShortDated: [false],
            returnsFormUsedRef: ['', [Validators.maxLength(255)]],
            notes: ['', [Validators.maxLength(1000)]]
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 
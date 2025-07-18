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
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, TextareaModule, CheckboxModule],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <div class="form-field">
                    <div class="flex items-center gap-2">
                        <p-checkbox
                            formControlName="hasNoReturnPolicy"
                            inputId="hasNoReturnPolicy"
                            [binary]="true"
                            [readonly]="isReadOnly"
                        />
                        <label for="hasNoReturnPolicy" class="cursor-pointer"> Client have a NO RETURN Policy </label>
                    </div>
                </div>

                <div class="form-field">
                    <label class="block text-sm mb-1">Comments</label>
                    <textarea
                        pTextarea
                        formControlName="noReturnPolicyComments"
                        rows="2"
                        class="w-full"
                        [readonly]="isReadOnly"
                    ></textarea>
                </div>

                <div class="form-field">
                    <div class="flex items-center gap-2">
                        <p-checkbox
                            formControlName="usesWarehouseReturnsForm"
                            inputId="usesWarehouseReturnsForm"
                            [binary]="true"
                            [readonly]="isReadOnly"
                        />
                        <label for="usesWarehouseReturnsForm" class="cursor-pointer">
                            3PL/Warehouse's Returns Form Used
                        </label>
                    </div>
                </div>

                <div class="form-field">
                    <label class="block text-sm mb-1">Comments</label>
                    <textarea
                        pTextarea
                        formControlName="warehouseReturnsFormComments"
                        rows="3"
                        class="w-full"
                        [readonly]="isReadOnly"
                    ></textarea>
                </div>

                <div class="form-field">
                    <label class="block text-sm mb-1">Notes</label>
                    <textarea
                        pTextarea
                        formControlName="notes"
                        rows="6"
                        class="w-full"
                        [readonly]="isReadOnly"
                    ></textarea>
                </div>
            </form>
        </div>
    `,
})
export class ReturnsProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.RETURNS_PROCESS;

    createForm(): FormGroup {
        return this.fb.group({
            id: [null], // ✅ Dodałem pole ID!
            hasNoReturnPolicy: [false],
            usesWarehouseReturnsForm: [false],
            noReturnPolicyComments: [''],
            warehouseReturnsFormComments: [''],
            notes: [''],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
}

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

interface HcLotReleaseConfig {
    productId: string;
    submittedBy: string;
    submissionEmailTo: string;
    notes: string;
}

@Component({
    selector: 'qc-hc-lot-release-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        DropdownModule,
        TextareaModule
    ],
    template: `
        <div class="space-y-6">
                    <form [formGroup]="form" class="space-y-6">
                        <!-- Product Selection -->
                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1" for="productId">
                                Product *
                            </label>
                            <input
                                pInputText
                                id="productId"
                                formControlName="productId"
                                placeholder="Select or enter product ID"
                                class="w-full"
                                [class.ng-invalid]="hasFieldError('productId')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('productId')" class="error-message">
                                {{ getFieldError('productId') }}
                            </div>
                            <div class="text-xs text-gray-500 mt-1">
                                This will be linked to products when they are created
                            </div>
                        </div>

                        <!-- Submission Configuration -->
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1">
                                    Submitted By *
                                </label>
                                <p-dropdown
                                    formControlName="submittedBy"
                                    [options]="submittedByOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    placeholder="Select who submits to Health Canada"
                                    styleClass="w-full"
                                    [class.ng-invalid]="hasFieldError('submittedBy')"
                                    [disabled]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('submittedBy')" class="error-message">
                                    {{ getFieldError('submittedBy') }}
                                </div>
                            </div>

                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1">
                                    Health Canada Submission Email
                                </label>
                                <input
                                    pInputText
                                    formControlName="submissionEmailTo"
                                    type="email"
                                    placeholder="cerb.lot_release@hc-sc.gc.ca"
                                    class="w-full"
                                    [class.ng-invalid]="hasFieldError('submissionEmailTo')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('submissionEmailTo')" class="error-message">
                                    {{ getFieldError('submissionEmailTo') }}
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
                                placeholder="Additional notes about the Health Canada lot release process for this product"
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
export class HcLotReleaseFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.HC_LOT_RELEASE;

    submittedByOptions = [
        { label: 'Quality & Compliance (Q&C)', value: 'QC' },
        { label: 'Marketing Authorization Holder (MAH)', value: 'MAH' },
        { label: 'Client', value: 'CLIENT' },
        { label: 'Third Party', value: 'THIRD_PARTY' },
        { label: 'Other', value: 'OTHER' }
    ];

    createForm(): FormGroup {
        return this.fb.group({
            productId: ['', [Validators.required]],
            submittedBy: ['', [Validators.required]],
            submissionEmailTo: ['cerb.lot_release@hc-sc.gc.ca', [Validators.email]],
            notes: ['']
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 
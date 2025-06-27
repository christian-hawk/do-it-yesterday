import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

@Component({
    selector: 'qc-products-form',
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
                                    Product Name *
                                </label>
                                <input
                                    pInputText
                                    formControlName="productName"
                                    placeholder="Enter product name"
                                    class="w-full"
                                    [class.ng-invalid]="hasFieldError('productName')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('productName')" class="error-message">
                                    {{ getFieldError('productName') }}
                                </div>
                            </div>

                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Alternate Name
                                </label>
                                <input
                                    pInputText
                                    formControlName="alternateName"
                                    placeholder="Research code or alternate name"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>

                            <div class="md:col-span-2">
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Approval/Launch Notes
                                </label>
                                <textarea
                                    pTextarea
                                    formControlName="approvalLaunchNotes"
                                    placeholder="Health Canada approval and launch information"
                                    rows="3"
                                    class="w-full"
                                    [readonly]="isReadOnly">
                                </textarea>
                            </div>

                            <div class="md:col-span-2">
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Discontinuation Notes
                                </label>
                                <textarea
                                    pTextarea
                                    formControlName="discontinuationNotes"
                                    placeholder="Discontinuation details (if applicable)"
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
export class ProductsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.PRODUCTS;

    createForm(): FormGroup {
        return this.fb.group({
            productName: ['', [Validators.required, Validators.maxLength(255)]],
            alternateName: ['', [Validators.maxLength(255)]],
            approvalLaunchNotes: ['', [Validators.maxLength(1000)]],
            discontinuationNotes: ['', [Validators.maxLength(1000)]]
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 
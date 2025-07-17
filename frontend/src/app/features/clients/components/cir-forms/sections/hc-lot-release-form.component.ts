import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ProductFormComponent, ProductFormMode } from '../../../../../shared/components';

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
        TextareaModule,
        ProductFormComponent,
    ],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <div class="form-field">
                    <qc-product-form
                        [mode]="ProductFormMode.SELECTOR"
                        label="Product"
                        [required]="true"
                        [disabled]="isReadOnly"
                        [initialProduct]="getInitialProduct()"
                        (productSelected)="onProductSelected($event)"
                        (productCleared)="onProductCleared()"
                        (validationChange)="onProductValidationChange($event)"
                        #productSelector
                    ></qc-product-form>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                    <div class="form-field">
                        <label class="block text-sm mb-1"> Submitted By * </label>
                        <p-dropdown
                            formControlName="submittedBy"
                            [options]="submittedByOptions"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select who submits to Health Canada"
                            styleClass="w-full"
                            [class.border-red-500]="hasFieldError('submittedBy')"
                            [disabled]="isReadOnly"
                        />
                        <div *ngIf="getFieldError('submittedBy')" class="text-rose-500 text-sm mt-1">
                            {{ getFieldError('submittedBy') }}
                        </div>
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1"> Health Canada Submission Email </label>
                        <input
                            pInputText
                            formControlName="submissionEmailTo"
                            type="email"
                            class="w-full"
                            [class.border-red-500]="hasFieldError('submissionEmailTo')"
                            [readonly]="isReadOnly"
                        />
                        <div *ngIf="getFieldError('submissionEmailTo')" class="text-rose-500 text-sm mt-1">
                            {{ getFieldError('submissionEmailTo') }}
                        </div>
                    </div>
                </div>

                <div class="form-field">
                    <label class="block text-sm mb-1"> Process Notes </label>
                    <textarea
                        pTextarea
                        formControlName="notes"
                        placeholder="Additional notes about the Health Canada lot release process for this product"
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
export class HcLotReleaseFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.HC_LOT_RELEASE;
    readonly ProductFormMode = ProductFormMode;

    submittedByOptions = [
        { label: 'Quality & Compliance (Q&C)', value: 'QC' },
        { label: 'Marketing Authorization Holder (MAH)', value: 'MAH' },
        { label: 'Client', value: 'CLIENT' },
        { label: 'Third Party', value: 'THIRD_PARTY' },
        { label: 'Other', value: 'OTHER' },
    ];

    @ViewChild('productSelector') productSelector!: ProductFormComponent;

    private cachedInitialProduct: any = null;
    private lastInitialDataHash: string = '';

    createForm(): FormGroup {
        return this.fb.group({
            productId: ['', [Validators.required]],
            submittedBy: ['', [Validators.required]],
            submissionEmailTo: ['', [Validators.email]],
            notes: [''],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }

    getInitialProduct(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedValues();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialProduct;
    }

    private refreshCachedValues(): void {
        this.cachedInitialProduct = this.buildInitialProduct();
    }

    private getInitialDataHash(): string {
        if (!this.initialData) return '';
        return JSON.stringify({
            productId: this.initialData.productId,
            productName: this.initialData.productName,
        });
    }

    private buildInitialProduct(): any {
        if (this.initialData && this.initialData.productId) {
            if (this.initialData.productName) {
                return {
                    id: this.initialData.productId,
                    productName: this.initialData.productName,
                };
            } else {
                return {
                    id: this.initialData.productId,
                };
            }
        }
        return null;
    }

    onProductSelected(product: any): void {
        this.form.patchValue({
            productId: product.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onProductCleared(): void {
        this.form.patchValue({
            productId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onProductValidationChange(isValid: boolean): void {
        const control = this.form.get('productId');
        if (control) {
            if (isValid) {
                control.setErrors(null);
            } else {
                control.setErrors({ required: true });
            }
        }
        this.validationChange.emit(this.isValid);
    }

    validateAndShowErrors(): void {
        console.log('Form validation - Status:', this.form.status);

        this.form.markAllAsTouched();
        this.form.updateValueAndValidity();

        // Mark selector components as touched to trigger validation
        this.productSelector?.markAsTouched();

        if (this.form.invalid) {
            console.log('Form contains errors');
            // Scroll to first error field
            const firstErrorField = document.querySelector('.border-red-500');
            if (firstErrorField) {
                firstErrorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        } else {
            console.log('Form is valid!');
        }
    }

    // BaseFormComponent interface method
    override validate(): boolean {
        console.log('HC Lot Release form validate() called');
        this.validateAndShowErrors();
        return this.form.valid;
    }
}

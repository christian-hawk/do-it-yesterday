import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ProductSelectorComponent } from '../../../../../shared/components/entity-selection';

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
        ProductSelectorComponent,
    ],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <qc-product-selector
                    label="Product"
                    [required]="true"
                    [disabled]="isReadOnly"
                    [initialValue]="getInitialProduct()"
                    (productSelected)="onProductSelected($event)"
                    (productCleared)="onProductCleared()"
                />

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
                            [class.ng-invalid]="hasFieldError('submittedBy')"
                            [disabled]="isReadOnly"
                        />
                        <div *ngIf="getFieldError('submittedBy')" class="error-message">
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
                            [class.ng-invalid]="hasFieldError('submissionEmailTo')"
                            [readonly]="isReadOnly"
                        />
                        <div *ngIf="getFieldError('submissionEmailTo')" class="error-message">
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
    styles: [
        `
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
        `,
    ],
})
export class HcLotReleaseFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.HC_LOT_RELEASE;

    submittedByOptions = [
        { label: 'Quality & Compliance (Q&C)', value: 'QC' },
        { label: 'Marketing Authorization Holder (MAH)', value: 'MAH' },
        { label: 'Client', value: 'CLIENT' },
        { label: 'Third Party', value: 'THIRD_PARTY' },
        { label: 'Other', value: 'OTHER' },
    ];

    private cachedInitialProduct: any = null;
    private lastInitialDataHash: string = '';

    createForm(): FormGroup {
        return this.fb.group({
            productId: [''],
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
}

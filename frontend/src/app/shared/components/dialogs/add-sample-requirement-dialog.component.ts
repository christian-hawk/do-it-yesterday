import { Component, OnInit, OnChanges, SimpleChanges, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { Textarea } from 'primeng/inputtextarea';

export interface SampleRequirementData {
    soldBy?: string;
    packageSize: string;
    qtyForFullTesting: string;
    qtyForIdTesting?: string;
    qtyForPackagingId?: string;
    qtyForLabTesting?: string;
    qtyForRetainsFull: string;
    qtyForRetainsId?: string;
    qtyForRetainsLab?: string;
}

// Custom validator to check for non-empty strings
function requiredNonEmpty(control: any) {
    const value = control.value;
    if (!value || (typeof value === 'string' && value.trim().length === 0)) {
        return { required: true };
    }
    return null;
}

@Component({
    selector: 'qc-add-sample-requirement-dialog',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, ButtonModule, InputTextModule, Textarea],
    template: `
        <div class="flex flex-col">
            <form [formGroup]="form" (ngSubmit)="onSubmit()">
                <div class="space-y-4">
                    <div>
                        <label for="soldBy" class="block text-sm font-medium text-gray-700 mb-1">
                            Sold By
                        </label>
                        <input
                            pInputText
                            id="soldBy"
                            formControlName="soldBy"
                            placeholder="e.g., bottles, cases, vials per carton"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label for="packageSize" class="block text-sm font-medium text-gray-700 mb-1">
                            Pkg. Size (smallest unit) <span class="text-red-500">*</span>
                        </label>
                        <input
                            pInputText
                            id="packageSize"
                            formControlName="packageSize"
                            placeholder="e.g., 1 vial per carton"
                            class="w-full"
                        />
                        <small
                            *ngIf="form.get('packageSize')?.invalid && form.get('packageSize')?.touched"
                            class="text-red-500"
                        >
                            Package size is required
                        </small>
                    </div>

                    <div>
                        <label for="qtyForFullTesting" class="block text-sm font-medium text-gray-700 mb-1">
                            Full Testing (C) <span class="text-red-500">*</span>
                        </label>
                        <input
                            pInputText
                            id="qtyForFullTesting"
                            formControlName="qtyForFullTesting"
                            placeholder="e.g., 1 unit OR NA"
                            class="w-full"
                        />
                        <small class="text-gray-500">Quantity for full testing</small>
                        <small
                            *ngIf="form.get('qtyForFullTesting')?.invalid && form.get('qtyForFullTesting')?.touched"
                            class="block text-red-500"
                        >
                            Quantity for full testing is required
                        </small>
                    </div>

                    <div>
                        <label for="qtyForIdTesting" class="block text-sm font-medium text-gray-700 mb-1">
                            Identity Testing (I)
                        </label>
                        <input
                            pInputText
                            id="qtyForIdTesting"
                            formControlName="qtyForIdTesting"
                            placeholder="e.g., 1 unit OR NA"
                            class="w-full"
                        />
                        <small class="text-gray-500">Quantity for identity testing</small>
                    </div>

                    <div>
                        <label for="qtyForPackagingId" class="block text-sm font-medium text-gray-700 mb-1">
                            Packaging ID (P)
                        </label>
                        <input
                            pInputText
                            id="qtyForPackagingId"
                            formControlName="qtyForPackagingId"
                            placeholder="e.g., 1 unit OR NA"
                            class="w-full"
                        />
                        <small class="text-gray-500">Quantity for packaging ID</small>
                    </div>

                    <div>
                        <label for="qtyForLabTesting" class="block text-sm font-medium text-gray-700 mb-1">
                            Lab Testing (L)
                        </label>
                        <input
                            pInputText
                            id="qtyForLabTesting"
                            formControlName="qtyForLabTesting"
                            placeholder="e.g., 1 unit OR NA"
                            class="w-full"
                        />
                        <small class="text-gray-500">Quantity for lab testing</small>
                    </div>

                    <div>
                        <label for="qtyForRetainsFull" class="block text-sm font-medium text-gray-700 mb-1">
                            Retain Samples (Full Testing) (R) <span class="text-red-500">*</span>
                        </label>
                        <input
                            pInputText
                            id="qtyForRetainsFull"
                            formControlName="qtyForRetainsFull"
                            placeholder="e.g., 1 unit OR NA"
                            class="w-full"
                        />
                        <small class="text-gray-500">Retention samples for full testing</small>
                        <small
                            *ngIf="form.get('qtyForRetainsFull')?.invalid && form.get('qtyForRetainsFull')?.touched"
                            class="block text-red-500"
                        >
                            Quantity for retains (full) is required
                        </small>
                    </div>

                    <div>
                        <label for="qtyForRetainsId" class="block text-sm font-medium text-gray-700 mb-1">
                            Retain Quantity (ID/PKG Testing) (R)
                        </label>
                        <input
                            pInputText
                            id="qtyForRetainsId"
                            formControlName="qtyForRetainsId"
                            placeholder="e.g., 1 unit OR NA"
                            class="w-full"
                        />
                        <small class="text-gray-500">Retention samples for ID/PKG testing</small>
                    </div>

                    <div>
                        <label for="qtyForRetainsLab" class="block text-sm font-medium text-gray-700 mb-1">
                            Retain Quantity (Lab/ID/PKG Testing) (R)
                        </label>
                        <input
                            pInputText
                            id="qtyForRetainsLab"
                            formControlName="qtyForRetainsLab"
                            placeholder="e.g., 1 unit OR NA"
                            class="w-full"
                        />
                        <small class="text-gray-500">Retention samples for lab/ID/PKG testing</small>
                    </div>
                </div>

                <div class="flex justify-end gap-2 mt-6">
                    <p-button label="Cancel" variant="outlined" severity="secondary" (click)="onCancel()" type="button" />
                    <p-button
                        label="{{ isEditMode ? 'Update' : 'Add' }}"
                        type="submit"
                        [disabled]="form.invalid"
                        severity="success"
                    />
                </div>
            </form>
        </div>
    `,
})
export class AddSampleRequirementDialogComponent implements OnInit, OnChanges {
    @Input() initialData?: SampleRequirementData;
    @Input() isEditMode = false;
    @Output() sampleRequirementAdded = new EventEmitter<SampleRequirementData>();
    @Output() cancelled = new EventEmitter<void>();

    private readonly fb = inject(FormBuilder);

    form!: FormGroup;

    ngOnInit() {
        this.initializeForm();
    }

    ngOnChanges(changes: SimpleChanges) {
        if (changes['initialData'] && !changes['initialData'].firstChange && this.form) {
            this.updateFormWithInitialData();
        }
    }

    private initializeForm() {
        this.form = this.fb.group({
            soldBy: [this.initialData?.soldBy || ''],
            packageSize: [this.initialData?.packageSize || '', [Validators.required, requiredNonEmpty]],
            qtyForFullTesting: [this.initialData?.qtyForFullTesting || '', [Validators.required, requiredNonEmpty]],
            qtyForIdTesting: [this.initialData?.qtyForIdTesting || ''],
            qtyForPackagingId: [this.initialData?.qtyForPackagingId || ''],
            qtyForLabTesting: [this.initialData?.qtyForLabTesting || ''],
            qtyForRetainsFull: [this.initialData?.qtyForRetainsFull || '', [Validators.required, requiredNonEmpty]],
            qtyForRetainsId: [this.initialData?.qtyForRetainsId || ''],
            qtyForRetainsLab: [this.initialData?.qtyForRetainsLab || ''],
        });
    }

    private updateFormWithInitialData() {
        if (this.initialData) {
            this.form.patchValue({
                soldBy: this.initialData.soldBy || '',
                packageSize: this.initialData.packageSize || '',
                qtyForFullTesting: this.initialData.qtyForFullTesting || '',
                qtyForIdTesting: this.initialData.qtyForIdTesting || '',
                qtyForPackagingId: this.initialData.qtyForPackagingId || '',
                qtyForLabTesting: this.initialData.qtyForLabTesting || '',
                qtyForRetainsFull: this.initialData.qtyForRetainsFull || '',
                qtyForRetainsId: this.initialData.qtyForRetainsId || '',
                qtyForRetainsLab: this.initialData.qtyForRetainsLab || '',
            });
        }
    }

    onSubmit() {
        if (this.form.valid) {
            this.sampleRequirementAdded.emit(this.form.value);
        } else {
            // Mark all fields as touched to show validation errors
            Object.keys(this.form.controls).forEach(key => {
                this.form.get(key)?.markAsTouched();
            });
        }
    }

    onCancel() {
        this.cancelled.emit();
    }
}
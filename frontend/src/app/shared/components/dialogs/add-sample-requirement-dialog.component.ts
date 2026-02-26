import { Component, OnInit, OnChanges, SimpleChanges, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { Textarea } from 'primeng/inputtextarea';

export interface SampleRequirementData {
    packageSize: string;
    qtyForTesting: string;
    qtyForIdTesting?: string;
    qtyForQc: string;
    qtyForRetains: string;
    qtyForOtherSamples: string;
    noteForTesting?: string;
    noteForIdTesting?: string;
    noteForQc?: string;
    noteForRetains?: string;
    noteForOtherSamples?: string;
    notes?: string;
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
                        <label for="qtyForTesting" class="block text-sm font-medium text-gray-700 mb-1">
                            QTY for Testing (units) <span class="text-red-500">*</span>
                        </label>
                        <input
                            pInputText
                            id="qtyForTesting"
                            formControlName="qtyForTesting"
                            placeholder="e.g., 1 unit OR NA"
                            class="w-full"
                        />
                        <small class="text-gray-500">Total units for testing</small>
                        <small
                            *ngIf="form.get('qtyForTesting')?.invalid && form.get('qtyForTesting')?.touched"
                            class="block text-red-500"
                        >
                            Quantity for testing is required
                        </small>
                    </div>

                    <div>
                        <label for="noteForTesting" class="block text-sm font-medium text-gray-700 mb-1">
                            Note for Testing
                        </label>
                        <textarea
                            pInputTextarea
                            id="noteForTesting"
                            formControlName="noteForTesting"
                            rows="2"
                            placeholder="Additional notes for testing..."
                            class="w-full"
                        ></textarea>
                    </div>

                    <div>
                        <label for="qtyForIdTesting" class="block text-sm font-medium text-gray-700 mb-1">
                            QTY for ID Testing (units)
                        </label>
                        <input
                            pInputText
                            id="qtyForIdTesting"
                            formControlName="qtyForIdTesting"
                            placeholder="e.g., 1 unit OR NA"
                            class="w-full"
                        />
                        <small class="text-gray-500">Quantity for ID testing</small>
                    </div>

                    <div>
                        <label for="noteForIdTesting" class="block text-sm font-medium text-gray-700 mb-1">
                            Note for ID Testing
                        </label>
                        <textarea
                            pInputTextarea
                            id="noteForIdTesting"
                            formControlName="noteForIdTesting"
                            rows="2"
                            placeholder="Additional notes for ID testing..."
                            class="w-full"
                        ></textarea>
                    </div>

                    <div>
                        <label for="qtyForQc" class="block text-sm font-medium text-gray-700 mb-1">
                            QTY for Q&C (units) <span class="text-red-500">*</span>
                        </label>
                        <input
                            pInputText
                            id="qtyForQc"
                            formControlName="qtyForQc"
                            placeholder="e.g., 1 unit OR NA"
                            class="w-full"
                        />
                        <small class="text-gray-500">Standard Q&C units</small>
                        <small
                            *ngIf="form.get('qtyForQc')?.invalid && form.get('qtyForQc')?.touched"
                            class="block text-red-500"
                        >
                            Quantity for Q&C is required
                        </small>
                    </div>

                    <div>
                        <label for="noteForQc" class="block text-sm font-medium text-gray-700 mb-1">
                            Note for Q&C
                        </label>
                        <textarea
                            pInputTextarea
                            id="noteForQc"
                            formControlName="noteForQc"
                            rows="2"
                            placeholder="Additional notes for Q&C..."
                            class="w-full"
                        ></textarea>
                    </div>

                    <div>
                        <label for="qtyForRetains" class="block text-sm font-medium text-gray-700 mb-1">
                            QTY for Retains (units) <span class="text-red-500">*</span>
                        </label>
                        <input
                            pInputText
                            id="qtyForRetains"
                            formControlName="qtyForRetains"
                            placeholder="e.g., 1 unit OR NA"
                            class="w-full"
                        />
                        <small
                            *ngIf="form.get('qtyForRetains')?.invalid && form.get('qtyForRetains')?.touched"
                            class="block text-red-500"
                        >
                            Quantity for retains is required
                        </small>
                    </div>

                    <div>
                        <label for="noteForRetains" class="block text-sm font-medium text-gray-700 mb-1">
                            Note for Retains
                        </label>
                        <textarea
                            pInputTextarea
                            id="noteForRetains"
                            formControlName="noteForRetains"
                            rows="2"
                            placeholder="Additional notes for retains..."
                            class="w-full"
                        ></textarea>
                    </div>

                    <div>
                        <label for="qtyForOtherSamples" class="block text-sm font-medium text-gray-700 mb-1">
                            QTY for Other Samples (units) <span class="text-red-500">*</span>
                        </label>
                        <input
                            pInputText
                            id="qtyForOtherSamples"
                            formControlName="qtyForOtherSamples"
                            placeholder="e.g., 2 unit OR NA"
                            class="w-full"
                        />
                        <small class="text-gray-500">Quantity requested as Other samples</small>
                        <small
                            *ngIf="form.get('qtyForOtherSamples')?.invalid && form.get('qtyForOtherSamples')?.touched"
                            class="block text-red-500"
                        >
                            Quantity for other samples is required
                        </small>
                    </div>

                    <div>
                        <label for="noteForOtherSamples" class="block text-sm font-medium text-gray-700 mb-1">
                            Note for Other Samples
                        </label>
                        <textarea
                            pInputTextarea
                            id="noteForOtherSamples"
                            formControlName="noteForOtherSamples"
                            rows="2"
                            placeholder="Specify if requested by Client, Health Canada etc..."
                            class="w-full"
                        ></textarea>
                    </div>
    
                    <!--
                    <div>
                        <label for="notes" class="block text-sm font-medium text-gray-700 mb-1"> Notes (Optional) </label>
                        <textarea
                            pInputTextarea
                            id="notes"
                            formControlName="notes"
                            rows="3"
                            placeholder="Additional notes..."
                            class="w-full"
                        ></textarea>
                    </div>
                    -->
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
            packageSize: [this.initialData?.packageSize || '', [Validators.required, requiredNonEmpty]],
            qtyForTesting: [this.initialData?.qtyForTesting || '', [Validators.required, requiredNonEmpty]],
            noteForTesting: [this.initialData?.noteForTesting || ''],
            qtyForIdTesting: [this.initialData?.qtyForIdTesting || ''],
            noteForIdTesting: [this.initialData?.noteForIdTesting || ''],
            qtyForQc: [this.initialData?.qtyForQc || '', [Validators.required, requiredNonEmpty]],
            noteForQc: [this.initialData?.noteForQc || ''],
            qtyForRetains: [this.initialData?.qtyForRetains || '', [Validators.required, requiredNonEmpty]],
            noteForRetains: [this.initialData?.noteForRetains || ''],
            qtyForOtherSamples: [this.initialData?.qtyForOtherSamples || '', [Validators.required, requiredNonEmpty]],
            noteForOtherSamples: [this.initialData?.noteForOtherSamples || ''],
            notes: [this.initialData?.notes || ''],
        });
    }

    private updateFormWithInitialData() {
        if (this.initialData) {
            this.form.patchValue({
                packageSize: this.initialData.packageSize || '',
                qtyForTesting: this.initialData.qtyForTesting || '',
                noteForTesting: this.initialData.noteForTesting || '',
                qtyForIdTesting: this.initialData.qtyForIdTesting || '',
                noteForIdTesting: this.initialData.noteForIdTesting || '',
                qtyForQc: this.initialData.qtyForQc || '',
                noteForQc: this.initialData.noteForQc || '',
                qtyForRetains: this.initialData.qtyForRetains || '',
                noteForRetains: this.initialData.noteForRetains || '',
                qtyForOtherSamples: this.initialData.qtyForOtherSamples || '',
                noteForOtherSamples: this.initialData.noteForOtherSamples || '',
                notes: this.initialData.notes || '',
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
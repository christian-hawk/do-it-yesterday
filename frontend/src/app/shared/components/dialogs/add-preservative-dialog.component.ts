import { Component, OnInit, OnChanges, SimpleChanges, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';

export interface PreservativeData {
    name: string;
    concentration?: string;
}

function requiredNonEmpty(control: any) {
    const value = control.value;
    if (!value || (typeof value === 'string' && value.trim().length === 0)) {
        return { required: true };
    }
    return null;
}

@Component({
    selector: 'qc-add-preservative-dialog',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, ButtonModule, InputTextModule],
    template: `
        <div class="flex flex-col">
            <form [formGroup]="form" (ngSubmit)="onSubmit()">
                <div class="space-y-4">
                    <div>
                        <label for="name" class="block text-sm font-medium text-gray-700 mb-1">
                            Preservative Name <span class="text-red-500">*</span>
                        </label>
                        <input
                            pInputText
                            id="name"
                            formControlName="name"
                            placeholder="e.g., Phenoxyethanol"
                            class="w-full"
                        />
                        <small *ngIf="form.get('name')?.invalid && form.get('name')?.touched" class="text-red-500">
                            Preservative name is required
                        </small>
                    </div>

                    <div>
                        <label for="concentration" class="block text-sm font-medium text-gray-700 mb-1">
                            Concentration
                        </label>
                        <input
                            pInputText
                            id="concentration"
                            formControlName="concentration"
                            placeholder="e.g., 0.8%"
                            class="w-full"
                        />
                    </div>
                </div>

                <div class="flex justify-end gap-2 mt-6">
                    <p-button label="Cancel" variant="outlined" severity="secondary" (click)="onCancel()" type="button" />
                    <p-button label="{{ isEditMode ? 'Update' : 'Add' }}" type="submit" [disabled]="form.invalid" severity="success" />
                </div>
            </form>
        </div>
    `,
})
export class AddPreservativeDialogComponent implements OnInit, OnChanges {
    @Input() initialData?: PreservativeData;
    @Input() isEditMode = false;
    @Output() preservativeSubmitted = new EventEmitter<PreservativeData>();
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
            name: [this.initialData?.name || '', [Validators.required, requiredNonEmpty]],
            concentration: [this.initialData?.concentration || ''],
        });
    }

    private updateFormWithInitialData() {
        this.form.patchValue({
            name: this.initialData?.name || '',
            concentration: this.initialData?.concentration || '',
        });
    }

    onSubmit() {
        if (this.form.valid) {
            const data: PreservativeData = {
                name: this.form.value.name,
                concentration: this.form.value.concentration || '',
            };
            this.preservativeSubmitted.emit(data);
        }
    }

    onCancel() {
        this.cancelled.emit();
    }
}

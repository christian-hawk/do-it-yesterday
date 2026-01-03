import { Component, OnInit, OnChanges, SimpleChanges, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';

export interface ProcessValidationData {
    protocolNumber?: string;
    reportNumber?: string;
}

function requireAtLeastOne(control: any) {
    const protocol = control.get('protocolNumber')?.value;
    const report = control.get('reportNumber')?.value;

    const protocolTrimmed = protocol && typeof protocol === 'string' ? protocol.trim() : '';
    const reportTrimmed = report && typeof report === 'string' ? report.trim() : '';

    if (!protocolTrimmed && !reportTrimmed) {
        return { requireAtLeastOne: true };
    }

    return null;
}

@Component({
    selector: 'qc-add-process-validation-dialog',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, ButtonModule, InputTextModule],
    template: `
        <div class="flex flex-col">
            <form [formGroup]="form" (ngSubmit)="onSubmit()">
                <div class="space-y-4">
                    <div>
                        <label for="protocolNumber" class="block text-sm font-medium text-gray-700 mb-1">Protocol Number</label>
                        <input
                            pInputText
                            id="protocolNumber"
                            formControlName="protocolNumber"
                            placeholder="e.g., PV-2025-001"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label for="reportNumber" class="block text-sm font-medium text-gray-700 mb-1">Report Number</label>
                        <input
                            pInputText
                            id="reportNumber"
                            formControlName="reportNumber"
                            placeholder="e.g., RPT-2025-010"
                            class="w-full"
                        />
                    </div>

                    <small *ngIf="form.errors?.requireAtLeastOne && (form.touched || form.dirty)" class="text-red-500">
                        Enter at least a protocol number or a report number
                    </small>
                </div>

                <div class="flex justify-end gap-2 mt-6">
                    <p-button label="Cancel" variant="outlined" severity="secondary" (click)="onCancel()" type="button" />
                    <p-button label="{{ isEditMode ? 'Update' : 'Add' }}" type="submit" [disabled]="form.invalid" severity="success" />
                </div>
            </form>
        </div>
    `,
})
export class AddProcessValidationDialogComponent implements OnInit, OnChanges {
    @Input() initialData?: ProcessValidationData;
    @Input() isEditMode = false;
    @Output() processValidationSubmitted = new EventEmitter<ProcessValidationData>();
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
        this.form = this.fb.group(
            {
                protocolNumber: [this.initialData?.protocolNumber || '', [Validators.maxLength(255)]],
                reportNumber: [this.initialData?.reportNumber || '', [Validators.maxLength(255)]],
            },
            { validators: [requireAtLeastOne] },
        );
    }

    private updateFormWithInitialData() {
        this.form.patchValue({
            protocolNumber: this.initialData?.protocolNumber || '',
            reportNumber: this.initialData?.reportNumber || '',
        });
    }

    onSubmit() {
        if (this.form.valid) {
            const protocolNumberRaw = this.form.value.protocolNumber;
            const reportNumberRaw = this.form.value.reportNumber;

            const protocolNumberTrimmed =
                protocolNumberRaw && typeof protocolNumberRaw === 'string' ? protocolNumberRaw.trim() : '';
            const reportNumberTrimmed =
                reportNumberRaw && typeof reportNumberRaw === 'string' ? reportNumberRaw.trim() : '';

            const data: ProcessValidationData = {
                protocolNumber: protocolNumberTrimmed || undefined,
                reportNumber: reportNumberTrimmed || undefined,
            };
            this.processValidationSubmitted.emit(data);
        }
    }

    onCancel() {
        this.cancelled.emit();
    }
}

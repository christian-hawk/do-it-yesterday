import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';

export interface ApprovedCarrierFormData {
    warehouseDetailId: string;
    direction?: 'INBOUND' | 'OUTBOUND';
    transportationProviderName?: string;
    heatedServiceRequired?: boolean;
    tempDataLoggersUsed?: boolean;
    loggerType?: string;
    notes?: string;
}

@Component({
    selector: 'qc-add-approved-carrier-dialog',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        DropdownModule,
        ButtonModule,
        InputTextModule,
        TextareaModule,
        CheckboxModule,
    ],
    template: `
        <div class="flex flex-col">
            <form [formGroup]="form" (ngSubmit)="onSubmit()">
                <div class="space-y-4">
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">
                            Warehouse <span class="text-red-500">*</span>
                        </label>
                        <p-dropdown
                            formControlName="warehouseDetailId"
                            [options]="warehouseOptions"
                            optionLabel="label"
                            optionValue="value"
                            [showClear]="true"
                            placeholder="Select warehouse"
                            class="w-full"
                        />
                        <small
                            *ngIf="form.get('warehouseDetailId')?.invalid && form.get('warehouseDetailId')?.touched"
                            class="text-red-500"
                        >
                            Warehouse is required
                        </small>
                    </div>

                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Direction</label>
                        <p-dropdown
                            formControlName="direction"
                            [options]="directionOptions"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select direction"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Transportation Provider</label>
                        <input
                            pInputText
                            formControlName="transportationProviderName"
                            placeholder="e.g., DHL, FedEx"
                            class="w-full"
                        />
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="flex items-center gap-2">
                            <p-checkbox formControlName="heatedServiceRequired" [binary]="true" />
                            <label>Heated Service Required</label>
                        </div>
                        <div class="flex items-center gap-2">
                            <p-checkbox formControlName="tempDataLoggersUsed" [binary]="true" />
                            <label>Temp Data Loggers Used</label>
                        </div>
                    </div>

                    <div *ngIf="form.value.tempDataLoggersUsed">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Logger Type</label>
                        <input pInputText formControlName="loggerType" placeholder="e.g., LIBERO CB" class="w-full" />
                    </div>

                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                        <textarea
                            pTextarea
                            formControlName="notes"
                            placeholder="Additional notes"
                            rows="3"
                            class="w-full"
                        ></textarea>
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
export class AddApprovedCarrierDialogComponent implements OnInit, OnChanges {
    @Input() initialData?: ApprovedCarrierFormData;
    @Input() isEditMode = false;
    @Input() warehouseOptions: Array<{ label: string; value: string }> = [];

    @Output() approvedCarrierSubmitted = new EventEmitter<ApprovedCarrierFormData>();
    @Output() cancelled = new EventEmitter<void>();

    private readonly fb = inject(FormBuilder);

    form!: FormGroup;

    directionOptions: Array<{ label: string; value: 'INBOUND' | 'OUTBOUND' }> = [
        { label: 'Outbound', value: 'OUTBOUND' },
        { label: 'Inbound', value: 'INBOUND' },
    ];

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
            warehouseDetailId: [this.initialData?.warehouseDetailId || '', [Validators.required]],
            direction: [this.initialData?.direction || 'OUTBOUND'],
            transportationProviderName: [this.initialData?.transportationProviderName || ''],
            heatedServiceRequired: [this.initialData?.heatedServiceRequired ?? false],
            tempDataLoggersUsed: [this.initialData?.tempDataLoggersUsed ?? false],
            loggerType: [this.initialData?.loggerType || ''],
            notes: [this.initialData?.notes || ''],
        });
    }

    private updateFormWithInitialData() {
        this.form.patchValue({
            warehouseDetailId: this.initialData?.warehouseDetailId || '',
            direction: this.initialData?.direction || 'OUTBOUND',
            transportationProviderName: this.initialData?.transportationProviderName || '',
            heatedServiceRequired: this.initialData?.heatedServiceRequired ?? false,
            tempDataLoggersUsed: this.initialData?.tempDataLoggersUsed ?? false,
            loggerType: this.initialData?.loggerType || '',
            notes: this.initialData?.notes || '',
        });
    }

    onSubmit() {
        if (this.form.valid) {
            this.approvedCarrierSubmitted.emit({
                warehouseDetailId: this.form.value.warehouseDetailId,
                direction: this.form.value.direction,
                transportationProviderName: this.form.value.transportationProviderName || undefined,
                heatedServiceRequired: !!this.form.value.heatedServiceRequired,
                tempDataLoggersUsed: !!this.form.value.tempDataLoggersUsed,
                loggerType: this.form.value.loggerType || undefined,
                notes: this.form.value.notes || undefined,
            });
        }
    }

    onCancel() {
        this.cancelled.emit();
    }
}

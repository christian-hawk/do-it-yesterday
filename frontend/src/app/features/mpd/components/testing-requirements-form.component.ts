import { Component, OnInit, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DropdownModule } from 'primeng/dropdown';
import { 
    ProductTestingRequirementsResponseDto, 
    CreateProductTestingRequirementsRequestDto, 
    UpdateProductTestingRequirementsRequestDto 
} from '@/app/core/services/product-testing-requirements.service';

@Component({
    selector: 'qc-testing-requirements-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule,
        DropdownModule
    ],
    template: `
        <form [formGroup]="form" class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="md:col-span-2">
                    <label class="block font-medium text-gray-700 mb-2">Testing Requirements</label>
                    <textarea
                        pInputTextarea
                        formControlName="testingRequirements"
                        placeholder="Describe the testing requirements"
                        rows="3"
                        class="w-full"
                    ></textarea>
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Testing Method</label>
                    <input
                        pInputText
                        formControlName="testingMethod"
                        placeholder="Testing method"
                        class="w-full"
                    />
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Testing Frequency</label>
                    <input
                        pInputText
                        formControlName="testingFrequency"
                        placeholder="Testing frequency"
                        class="w-full"
                    />
                </div>

                <div class="md:col-span-2">
                    <label class="block font-medium text-gray-700 mb-2">Acceptance Criteria</label>
                    <textarea
                        pInputTextarea
                        formControlName="acceptanceCriteria"
                        placeholder="Acceptance criteria"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Testing Location</label>
                    <input
                        pInputText
                        formControlName="testingLocation"
                        placeholder="Testing location"
                        class="w-full"
                    />
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Testing Contact ID</label>
                    <input
                        pInputText
                        formControlName="testingContactId"
                        placeholder="Testing contact ID"
                        class="w-full"
                    />
                </div>

                <div class="md:col-span-2">
                    <label class="block font-medium text-gray-700 mb-2">Retesting Requirements</label>
                    <textarea
                        pInputTextarea
                        formControlName="retestingRequirements"
                        placeholder="Retesting requirements"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>

                <div class="md:col-span-2">
                    <label class="block font-medium text-gray-700 mb-2">Stability Study Requirements</label>
                    <textarea
                        pInputTextarea
                        formControlName="stabilityStudyRequirements"
                        placeholder="Stability study requirements"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>

                <div class="md:col-span-2">
                    <label class="block font-medium text-gray-700 mb-2">Additional Testing Notes</label>
                    <textarea
                        pInputTextarea
                        formControlName="additionalTestingNotes"
                        placeholder="Additional testing notes"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>
            </div>
        </form>
    `
})
export class TestingRequirementsFormComponent implements OnInit {
    @Input() initialData: ProductTestingRequirementsResponseDto | null = null;
    @Input() productId: string | null = null;
    @Output() validationChange = new EventEmitter<boolean>();

    private fb = inject(FormBuilder);

    form!: FormGroup;

    ngOnInit() {
        this.initializeForm();
        if (this.initialData) {
            this.loadFormData();
        }
    }

    private initializeForm() {
        this.form = this.fb.group({
            testingRequirements: [''],
            testingMethod: [''],
            testingFrequency: [''],
            acceptanceCriteria: [''],
            testingLocation: [''],
            testingContactId: [''],
            retestingRequirements: [''],
            stabilityStudyRequirements: [''],
            additionalTestingNotes: ['']
        });

        this.form.statusChanges.subscribe(() => {
            this.validationChange.emit(this.form.valid);
        });
    }

    private loadFormData() {
        if (this.initialData) {
            this.form.patchValue(this.initialData);
        }
    }

    getFormValue(): CreateProductTestingRequirementsRequestDto | UpdateProductTestingRequirementsRequestDto {
        const formValue = this.form.value;
        
        if (this.initialData) {
            return formValue as UpdateProductTestingRequirementsRequestDto;
        } else {
            return {
                ...formValue,
                productId: this.productId!
            } as CreateProductTestingRequirementsRequestDto;
        }
    }

    resetForm() {
        this.form.reset();
    }

    hasFieldError(fieldName: string): boolean {
        const field = this.form.get(fieldName);
        return field ? field.invalid && (field.dirty || field.touched) : false;
    }

    getFieldError(fieldName: string): string | null {
        const field = this.form.get(fieldName);
        if (!field?.errors || !field.touched) return null;

        if (field.errors['required']) return 'This field is required';
        if (field.errors['maxlength']) return `Maximum length is ${field.errors['maxlength'].requiredLength}`;

        return null;
    }
} 
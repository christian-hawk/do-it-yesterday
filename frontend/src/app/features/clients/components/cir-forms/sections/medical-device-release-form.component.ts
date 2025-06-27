import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

@Component({
    selector: 'qc-medical-device-release-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        TextareaModule,
        CheckboxModule
    ],
    template: `
        <div class="space-y-6">
                    <form [formGroup]="form" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Device Class
                                </label>
                                <select
                                    formControlName="deviceClass"
                                    class="w-full border border-gray-300 rounded-md px-3 py-2"
                                    [disabled]="isReadOnly"
                                >
                                    <option value="">Select device class</option>
                                    <option value="Class I">Class I</option>
                                    <option value="Class II">Class II</option>
                                    <option value="Class III">Class III</option>
                                    <option value="Class IV">Class IV</option>
                                </select>
                            </div>

                            <div class="md:col-span-2">
                                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                    <div class="flex items-center gap-2">
                                        <p-checkbox
                                            formControlName="receivedIntoQuarantine"
                                            [binary]="true"
                                            [disabled]="isReadOnly"
                                        />
                                        <label class="">Received into Quarantine</label>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <p-checkbox
                                            formControlName="verificationByQnCRequired"
                                            [binary]="true"
                                            [disabled]="isReadOnly"
                                        />
                                        <label class="">Verification by Q&C Required</label>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <p-checkbox
                                            formControlName="destructionApprovedByQnC"
                                            [binary]="true"
                                            [disabled]="isReadOnly"
                                        />
                                        <label class="">Destruction Approved by Q&C</label>
                                    </div>
                                </div>
                            </div>

                            <div class="md:col-span-2">
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Comments
                                </label>
                                <textarea
                                    pTextarea
                                    formControlName="comments"
                                    placeholder="Medical device release comments"
                                    rows="3"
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
export class MedicalDeviceReleaseFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.MEDICAL_DEVICE_RELEASE;

    createForm(): FormGroup {
        return this.fb.group({
            deviceClass: ['', [Validators.maxLength(50)]],
            receivedIntoQuarantine: [false],
            verificationByQnCRequired: [false],
            destructionApprovedByQnC: [false],
            comments: ['', [Validators.maxLength(1000)]]
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 
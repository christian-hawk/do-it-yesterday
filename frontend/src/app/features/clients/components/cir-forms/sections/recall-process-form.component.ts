import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ContactSelectorComponent } from '../../../../../shared/components/entity-selection/contact-selector.component';

@Component({
    selector: 'qc-recall-process-form',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, TextareaModule, ContactSelectorComponent],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <qc-contact-selector
                            label="Emergency Contact 1"
                            [required]="true"
                            [showCreateButton]="true"
                            [disabled]="isReadOnly"
                            [initialValue]="getInitialEmergencyContact1()"
                            (contactSelected)="onEmergencyContact1Selected($event)"
                            (contactCleared)="onEmergencyContact1Cleared()"
                            (validationChange)="onEmergencyContact1ValidationChange($event)"
                            #emergencyContact1Selector
                        />
                    </div>

                    <div>
                        <qc-contact-selector
                            label="Emergency Contact 2"
                            [required]="true"
                            [showCreateButton]="true"
                            [disabled]="isReadOnly"
                            [initialValue]="getInitialEmergencyContact2()"
                            (contactSelected)="onEmergencyContact2Selected($event)"
                            (contactCleared)="onEmergencyContact2Cleared()"
                            (validationChange)="onEmergencyContact2ValidationChange($event)"
                            #emergencyContact2Selector
                        />
                    </div>

                    <div>
                        <qc-contact-selector
                            label="Reporting to HC Contact"
                            [required]="true"
                            [showCreateButton]="true"
                            [disabled]="isReadOnly"
                            [initialValue]="getInitialReportingToHcContact()"
                            (contactSelected)="onReportingToHcContactSelected($event)"
                            (contactCleared)="onReportingToHcContactCleared()"
                            (validationChange)="onReportingToHcContactValidationChange($event)"
                            #reportingToHcContactSelector
                        />
                    </div>

                    <div>
                        <qc-contact-selector
                            label="Follow-up to HC Contact"
                            [required]="true"
                            [showCreateButton]="true"
                            [disabled]="isReadOnly"
                            [initialValue]="getInitialFollowUpToHcContact()"
                            (contactSelected)="onFollowUpToHcContactSelected($event)"
                            (contactCleared)="onFollowUpToHcContactCleared()"
                            (validationChange)="onFollowUpToHcContactValidationChange($event)"
                            #followUpToHcContactSelector
                        />
                    </div>
                </div>

                <div class="form-field">
                    <label class="block text-sm mb-1"> Notes </label>
                    <textarea
                        pTextarea
                        formControlName="notes"
                        placeholder="Emergency contact procedures and additional notes"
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
export class RecallProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.RECALL_PROCESS;

    @ViewChild('emergencyContact1Selector') emergencyContact1Selector!: ContactSelectorComponent;
    @ViewChild('emergencyContact2Selector') emergencyContact2Selector!: ContactSelectorComponent;
    @ViewChild('reportingToHcContactSelector') reportingToHcContactSelector!: ContactSelectorComponent;
    @ViewChild('followUpToHcContactSelector') followUpToHcContactSelector!: ContactSelectorComponent;

    createForm(): FormGroup {
        return this.fb.group({
            emergencyContact1Id: ['', [Validators.required]],
            emergencyContact2Id: ['', [Validators.required]],
            reportingToHcContactId: ['', [Validators.required]],
            followUpToHcContactId: ['', [Validators.required]],
            notes: ['', [Validators.maxLength(1000)]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }

    getInitialEmergencyContact1(): any {
        return this.initialData?.emergencyContact1Id ? { id: this.initialData.emergencyContact1Id } : null;
    }

    getInitialEmergencyContact2(): any {
        return this.initialData?.emergencyContact2Id ? { id: this.initialData.emergencyContact2Id } : null;
    }

    getInitialReportingToHcContact(): any {
        return this.initialData?.reportingToHcContactId ? { id: this.initialData.reportingToHcContactId } : null;
    }

    getInitialFollowUpToHcContact(): any {
        return this.initialData?.followUpToHcContactId ? { id: this.initialData.followUpToHcContactId } : null;
    }

    onEmergencyContact1Selected(contact: any): void {
        this.form.patchValue({
            emergencyContact1Id: contact.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onEmergencyContact1Cleared(): void {
        this.form.patchValue({
            emergencyContact1Id: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onEmergencyContact2Selected(contact: any): void {
        this.form.patchValue({
            emergencyContact2Id: contact.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onEmergencyContact2Cleared(): void {
        this.form.patchValue({
            emergencyContact2Id: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onReportingToHcContactSelected(contact: any): void {
        this.form.patchValue({
            reportingToHcContactId: contact.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onReportingToHcContactCleared(): void {
        this.form.patchValue({
            reportingToHcContactId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onFollowUpToHcContactSelected(contact: any): void {
        this.form.patchValue({
            followUpToHcContactId: contact.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onFollowUpToHcContactCleared(): void {
        this.form.patchValue({
            followUpToHcContactId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onEmergencyContact1ValidationChange(isValid: boolean): void {
        const control = this.form.get('emergencyContact1Id');
        if (control) {
            if (isValid) {
                control.setErrors(null);
            } else {
                control.setErrors({ required: true });
            }
        }
        this.validationChange.emit(this.isValid);
    }

    onEmergencyContact2ValidationChange(isValid: boolean): void {
        const control = this.form.get('emergencyContact2Id');
        if (control) {
            if (isValid) {
                control.setErrors(null);
            } else {
                control.setErrors({ required: true });
            }
        }
        this.validationChange.emit(this.isValid);
    }

    onReportingToHcContactValidationChange(isValid: boolean): void {
        const control = this.form.get('reportingToHcContactId');
        if (control) {
            if (isValid) {
                control.setErrors(null);
            } else {
                control.setErrors({ required: true });
            }
        }
        this.validationChange.emit(this.isValid);
    }

    onFollowUpToHcContactValidationChange(isValid: boolean): void {
        const control = this.form.get('followUpToHcContactId');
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
        this.emergencyContact1Selector?.markAsTouched();
        this.emergencyContact2Selector?.markAsTouched();
        this.reportingToHcContactSelector?.markAsTouched();
        this.followUpToHcContactSelector?.markAsTouched();
        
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
        console.log('Recall process form validate() called');
        this.validateAndShowErrors();
        return this.form.valid;
    }
}

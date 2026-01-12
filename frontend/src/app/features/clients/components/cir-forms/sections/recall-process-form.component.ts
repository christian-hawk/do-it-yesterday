import { Component, OnInit, ViewChild, SimpleChanges } from '@angular/core';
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
                            [required]="false"
                            [showCreateButton]="true"
                            [disabled]="isReadOnly"
                            [initialValue]="initialEmergencyContact1"
                            (contactSelected)="onEmergencyContact1Selected($event)"
                            (contactCleared)="onEmergencyContact1Cleared()"
                            (validationChange)="onEmergencyContact1ValidationChange($event)"
                            #emergencyContact1Selector
                        />
                    </div>

                    <div>
                        <qc-contact-selector
                            label="Emergency Contact 2"
                            [required]="false"
                            [showCreateButton]="true"
                            [disabled]="isReadOnly"
                            [initialValue]="initialEmergencyContact2"
                            (contactSelected)="onEmergencyContact2Selected($event)"
                            (contactCleared)="onEmergencyContact2Cleared()"
                            (validationChange)="onEmergencyContact2ValidationChange($event)"
                            #emergencyContact2Selector
                        />
                    </div>

                    <div>
                        <qc-contact-selector
                            label="Reporting to HC Contact"
                            [required]="false"
                            [showCreateButton]="true"
                            [disabled]="isReadOnly"
                            [initialValue]="initialReportingToHcContact"
                            (contactSelected)="onReportingToHcContactSelected($event)"
                            (contactCleared)="onReportingToHcContactCleared()"
                            (validationChange)="onReportingToHcContactValidationChange($event)"
                            #reportingToHcContactSelector
                        />
                    </div>

                    <div>
                        <qc-contact-selector
                            label="Follow-up to HC Contact"
                            [required]="false"
                            [showCreateButton]="true"
                            [disabled]="isReadOnly"
                            [initialValue]="initialFollowUpToHcContact"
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

    initialEmergencyContact1: any = null;
    initialEmergencyContact2: any = null;
    initialReportingToHcContact: any = null;
    initialFollowUpToHcContact: any = null;

    @ViewChild('emergencyContact1Selector') emergencyContact1Selector!: ContactSelectorComponent;
    @ViewChild('emergencyContact2Selector') emergencyContact2Selector!: ContactSelectorComponent;
    @ViewChild('reportingToHcContactSelector') reportingToHcContactSelector!: ContactSelectorComponent;
    @ViewChild('followUpToHcContactSelector') followUpToHcContactSelector!: ContactSelectorComponent;

    createForm(): FormGroup {
        return this.fb.group({
            id: [null],
            emergencyContact1Id: [''],
            emergencyContact2Id: [''],
            reportingToHcContactId: [''],
            followUpToHcContactId: [''],
            notes: ['', [Validators.maxLength(1000)]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
        this.refreshInitialContactInputs();
    }

    override ngOnChanges(changes: SimpleChanges): void {
        super.ngOnChanges(changes);
        if (changes['initialData']) {
            this.refreshInitialContactInputs();
        }
    }

    private refreshInitialContactInputs(): void {
        const e1 = this.initialData?.emergencyContact1Id || null;
        const e2 = this.initialData?.emergencyContact2Id || null;
        const r = this.initialData?.reportingToHcContactId || null;
        const f = this.initialData?.followUpToHcContactId || null;

        this.initialEmergencyContact1 = e1 ? { id: e1 } : null;
        this.initialEmergencyContact2 = e2 ? { id: e2 } : null;
        this.initialReportingToHcContact = r ? { id: r } : null;
        this.initialFollowUpToHcContact = f ? { id: f } : null;
    }

    onEmergencyContact1Selected(contact: any): void {
        this.form.patchValue({
            emergencyContact1Id: contact.id,
        });
    }

    onEmergencyContact1Cleared(): void {
        this.form.patchValue({
            emergencyContact1Id: '',
        });
    }

    onEmergencyContact2Selected(contact: any): void {
        this.form.patchValue({
            emergencyContact2Id: contact.id,
        });
    }

    onEmergencyContact2Cleared(): void {
        this.form.patchValue({
            emergencyContact2Id: '',
        });
    }

    onReportingToHcContactSelected(contact: any): void {
        this.form.patchValue({
            reportingToHcContactId: contact.id,
        });
    }

    onReportingToHcContactCleared(): void {
        this.form.patchValue({
            reportingToHcContactId: '',
        });
    }

    onFollowUpToHcContactSelected(contact: any): void {
        this.form.patchValue({
            followUpToHcContactId: contact.id,
        });
    }

    onFollowUpToHcContactCleared(): void {
        this.form.patchValue({
            followUpToHcContactId: '',
        });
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
        this.validationChange.emit(this.form.valid);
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
        this.validationChange.emit(this.form.valid);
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
        this.validationChange.emit(this.form.valid);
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
        this.validationChange.emit(this.form.valid);
    }

    validateAndShowErrors(): void {
        this.form.markAllAsTouched();
        this.form.updateValueAndValidity();
        this.emergencyContact1Selector?.markAsTouched();
        this.emergencyContact2Selector?.markAsTouched();
        this.reportingToHcContactSelector?.markAsTouched();
        this.followUpToHcContactSelector?.markAsTouched();

        if (this.form.invalid) {
            const firstErrorField = document.querySelector('.border-red-500');
            if (firstErrorField) {
                firstErrorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    }

    override validate(): boolean {
        this.validateAndShowErrors();
        return this.form.valid;
    }
}

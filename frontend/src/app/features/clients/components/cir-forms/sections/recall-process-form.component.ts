import { Component, OnInit, ViewChild, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormBuilder } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ContactSelectorComponent } from '../../../../../shared/components/entity-selection/contact-selector.component';

@Component({
    selector: 'qc-recall-process-form',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, TextareaModule, ContactSelectorComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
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

    @ViewChild('emergencyContact1Selector') emergencyContact1Selector!: ContactSelectorComponent;
    @ViewChild('emergencyContact2Selector') emergencyContact2Selector!: ContactSelectorComponent;
    @ViewChild('reportingToHcContactSelector') reportingToHcContactSelector!: ContactSelectorComponent;
    @ViewChild('followUpToHcContactSelector') followUpToHcContactSelector!: ContactSelectorComponent;

    private cachedInitialEmergencyContact1: any = null;
    private cachedInitialEmergencyContact2: any = null;
    private cachedInitialReportingToHcContact: any = null;
    private cachedInitialFollowUpToHcContact: any = null;
    private lastEmergencyContact1Hash: string = '';
    private lastEmergencyContact2Hash: string = '';
    private lastReportingToHcContactHash: string = '';
    private lastFollowUpToHcContactHash: string = '';

    constructor(protected override fb: FormBuilder, private cdr: ChangeDetectorRef) {
        super(fb);
    }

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
        if (this.initialData) {
            this.form.patchValue({
                id: this.initialData.id,
                emergencyContact1Id: this.initialData.emergencyContact1Id,
                emergencyContact2Id: this.initialData.emergencyContact2Id,
                reportingToHcContactId: this.initialData.reportingToHcContactId,
                followUpToHcContactId: this.initialData.followUpToHcContactId,
                notes: this.initialData.notes,
            });
            
            this.cdr.markForCheck();
        }
    }

    get initialEmergencyContact1(): any {
        const hash = JSON.stringify(this.initialData?.emergencyContact1Id);
        if (hash !== this.lastEmergencyContact1Hash) {
            this.lastEmergencyContact1Hash = hash;
            this.cachedInitialEmergencyContact1 = this.initialData?.emergencyContact1Id ? { id: this.initialData.emergencyContact1Id } : null;
        }
        return this.cachedInitialEmergencyContact1;
    }

    get initialEmergencyContact2(): any {
        const hash = JSON.stringify(this.initialData?.emergencyContact2Id);
        if (hash !== this.lastEmergencyContact2Hash) {
            this.lastEmergencyContact2Hash = hash;
            this.cachedInitialEmergencyContact2 = this.initialData?.emergencyContact2Id ? { id: this.initialData.emergencyContact2Id } : null;
        }
        return this.cachedInitialEmergencyContact2;
    }

    get initialReportingToHcContact(): any {
        const hash = JSON.stringify(this.initialData?.reportingToHcContactId);
        if (hash !== this.lastReportingToHcContactHash) {
            this.lastReportingToHcContactHash = hash;
            this.cachedInitialReportingToHcContact = this.initialData?.reportingToHcContactId ? { id: this.initialData.reportingToHcContactId } : null;
        }
        return this.cachedInitialReportingToHcContact;
    }

    get initialFollowUpToHcContact(): any {
        const hash = JSON.stringify(this.initialData?.followUpToHcContactId);
        if (hash !== this.lastFollowUpToHcContactHash) {
            this.lastFollowUpToHcContactHash = hash;
            this.cachedInitialFollowUpToHcContact = this.initialData?.followUpToHcContactId ? { id: this.initialData.followUpToHcContactId } : null;
        }
        return this.cachedInitialFollowUpToHcContact;
    }

    onEmergencyContact1Selected(contact: any): void {
        this.form.patchValue({
            emergencyContact1Id: contact.id,
        });
        this.cdr.markForCheck();
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.form.valid);
    }

    onEmergencyContact1Cleared(): void {
        this.form.patchValue({
            emergencyContact1Id: '',
        });
        this.cdr.markForCheck();
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.form.valid);
    }

    onEmergencyContact2Selected(contact: any): void {
        this.form.patchValue({
            emergencyContact2Id: contact.id,
        });
        this.cdr.markForCheck();
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.form.valid);
    }

    onEmergencyContact2Cleared(): void {
        this.form.patchValue({
            emergencyContact2Id: '',
        });
        this.cdr.markForCheck();
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.form.valid);
    }

    onReportingToHcContactSelected(contact: any): void {
        this.form.patchValue({
            reportingToHcContactId: contact.id,
        });
        this.cdr.markForCheck();
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.form.valid);
    }

    onReportingToHcContactCleared(): void {
        this.form.patchValue({
            reportingToHcContactId: '',
        });
        this.cdr.markForCheck();
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.form.valid);
    }

    onFollowUpToHcContactSelected(contact: any): void {
        this.form.patchValue({
            followUpToHcContactId: contact.id,
        });
        this.cdr.markForCheck();
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.form.valid);
    }

    onFollowUpToHcContactCleared(): void {
        this.form.patchValue({
            followUpToHcContactId: '',
        });
        this.cdr.markForCheck();
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.form.valid);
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

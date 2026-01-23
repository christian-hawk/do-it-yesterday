import { Component, OnInit, ViewChild, SimpleChanges,ChangeDetectionStrategy, ChangeDetectorRef,  } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormBuilder  } from '@angular/forms';
import { takeUntil } from 'rxjs/operators';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ContactSelectorComponent } from '../../../../../shared/components/entity-selection/contact-selector.component';
import { SopManagerComponent } from '../../../../../shared/components';
import { SopWithRelationship } from '../../../../../shared/components/sop-manager/sop-manager.component';

@Component({
    selector: 'qc-recall-process-form',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, TextareaModule, ContactSelectorComponent, SopManagerComponent],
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

                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Associated SOPs</h4>

                    <qc-sop-manager
                        [label]="'Recall Process SOPs'"
                        [required]="false"
                        [disabled]="isReadOnly"
                        [deferredSave]="true"
                        [initialSops]="initialSopsValue"
                        (sopsUpdated)="onSopsUpdated($event)"
                        (sopAdded)="onSopAdded($event)"
                        (sopRemoved)="onSopRemoved($event)"
                    />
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

    initialSopsValue: SopWithRelationship[] = [];
    private lastInitialDataId: string | null = null;

    initialEmergencyContact1: any = null;
    initialEmergencyContact2: any = null;
    initialReportingToHcContact: any = null;
    initialFollowUpToHcContact: any = null;

    @ViewChild('emergencyContact1Selector') emergencyContact1Selector!: ContactSelectorComponent;
    @ViewChild('emergencyContact2Selector') emergencyContact2Selector!: ContactSelectorComponent;
    @ViewChild('reportingToHcContactSelector') reportingToHcContactSelector!: ContactSelectorComponent;
    @ViewChild('followUpToHcContactSelector') followUpToHcContactSelector!: ContactSelectorComponent;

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
            sops: [[]],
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

    override ngOnChanges(changes: SimpleChanges): void {
        if (changes['isReadOnly']) {
            this.updateFormDisabledState();
        }

        if (!changes['initialData']) {
            return;
        }

        this.refreshInitialContactInputs();

        if (this.initialData && typeof this.initialData === 'object') {
            const { sops, ...rest } = this.initialData as any;
            try {
                this.form.patchValue(rest, { emitEvent: false });
            } catch {
                // Ignore patch errors for partial payloads
            }
        }

        const currentId = this.initialData?.id ?? null;
        const idChanged = currentId !== this.lastInitialDataId;
        this.lastInitialDataId = currentId;

        const sops = this.initialData?.sops;
        const sopsArray = Array.isArray(sops) ? sops : [];
        const sopsHaveSopObjects = sopsArray.some((s: any) => s?.sop?.id);

        if (idChanged && sopsArray.length === 0) {
            this.initialSopsValue = [];
            this.form.patchValue({ sops: [] }, { emitEvent: false });
            return;
        }

        if (sopsHaveSopObjects) {
            const validSops = sopsArray.filter(
                (sopWithRel: any) =>
                    sopWithRel &&
                    typeof sopWithRel === 'object' &&
                    sopWithRel.sop &&
                    typeof sopWithRel.sop === 'object' &&
                    sopWithRel.sop.id,
            );

            this.initialSopsValue = validSops;

            const currentFormSops = this.form.get('sops')?.value;
            const currentFormSopsArray = Array.isArray(currentFormSops) ? currentFormSops : [];
            const formHasSopObjects = currentFormSopsArray.some((x: any) => x?.sop?.id);
            if (!formHasSopObjects) {
                this.form.patchValue({ sops: validSops }, { emitEvent: false });
            }
            return;
        }

        // If initialData is in API-payload shape (e.g. [{sopId, relationshipId}]), keep showing the last known SOP objects.
        if (this.initialSopsValue.length > 0) {
            const currentFormSops = this.form.get('sops')?.value;
            const currentFormSopsArray = Array.isArray(currentFormSops) ? currentFormSops : [];
            const formHasSopObjects = currentFormSopsArray.some((x: any) => x?.sop?.id);
            if (!formHasSopObjects) {
                this.form.patchValue({ sops: this.initialSopsValue }, { emitEvent: false });
            }
        }
    }

    protected override setupFormSubscriptions(): void {
        this.form.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((formData) => {
            const transformedData = { ...formData } as any;

            if (transformedData.sops && Array.isArray(transformedData.sops)) {
                transformedData.sops = transformedData.sops
                    .map((sopWithRel: any) => {
                        if (sopWithRel.sopId) {
                            return sopWithRel;
                        }

                        const sop = sopWithRel.sop?.data || sopWithRel.sop;

                        if (sop?.id) {
                            const sopFields: any = {
                                zenqmsId: sop.zenqmsId,
                                sopNumber: sop.sopNumber,
                                sopTitle: sop.sopTitle,
                                sopRevision: sop.sopRevision,
                                revisionDate: sop.revisionDate,
                                nextReviewDate: sop.nextReviewDate,
                                documentUrl: sop.documentUrl,
                                managedBy: sop.managedBy,
                                context: sop.context,
                                lastSyncedAt: sop.lastSyncedAt,
                                syncStatus: sop.syncStatus,
                                warehouseDetailId: sop.warehouseDetailId,
                            };

                            Object.keys(sopFields).forEach((key) => {
                                if (sopFields[key] === undefined) {
                                    delete sopFields[key];
                                }
                            });

                            if (sop._isNew || (typeof sop.id === 'string' && sop.id.startsWith('temp-'))) {
                                return {
                                    id: sop.id,
                                    _isNew: true,
                                    relationshipId: sopWithRel.relationshipId,
                                    ...sopFields,
                                };
                            }

                            return {
                                sopId: sop.id,
                                relationshipId: sopWithRel.relationshipId,
                                ...sopFields,
                            };
                        }
                        return null;
                    })
                    .filter(Boolean);
            }

            this.formChange.emit(transformedData);
        });

        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe((status) => {
            this.validationChange.emit(status === 'VALID');
        });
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

    onSopsUpdated(sops: SopWithRelationship[]): void {
        this.form.patchValue({
            sops: sops,
        });
    }

    onSopAdded(sopWithRel: SopWithRelationship): void {
        const currentSops = this.form.get('sops')?.value || [];
        const updatedSops = [...currentSops, sopWithRel];
        this.form.patchValue({
            sops: updatedSops,
        });
    }

    onSopRemoved(sopId: string): void {
        const currentSops = this.form.get('sops')?.value || [];
        const updatedSops = currentSops.filter((sopWithRel: SopWithRelationship) => {
            return sopWithRel?.sop?.id && sopWithRel.sop.id !== sopId;
        });
        this.form.patchValue({
            sops: updatedSops,
        });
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

import { Component, OnInit, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { takeUntil } from 'rxjs/operators';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { OrganizationSelectorComponent } from '../../../../../shared/components/entity-selection';
import { SopManagerComponent } from '../../../../../shared/components';
import { SopWithRelationship } from '../../../../../shared/components/sop-manager/sop-manager.component';

interface PvProcessConfig {
    aeAssessmentOrganizationId: string;
    aeReportingEmail: string;
    pmsOrganizationId: string;
    pmsEmail: string;
    literatureSearchOrganizationId: string;
    notes: string;
    sops: any[];
}



@Component({
    selector: 'qc-pv-process-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        DropdownModule,
        CheckboxModule,
        TextareaModule,
        OrganizationSelectorComponent,
        SopManagerComponent,
    ],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Adverse Event (AE) Assessment</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <qc-organization-selector
                            label="AE Assessment Organization"
                            [disabled]="isReadOnly"
                            [useInlineForm]="true"
                            [showCreateButton]="true"
                            [initialValue]="initialAeOrganization"
                            (organizationSelected)="onAeOrganizationSelected($event)"
                            (organizationCleared)="onAeOrganizationCleared()"
                            (organizationCreated)="onAeOrganizationSelected($event)"
                        />

                        <div class="form-field">
                            <label class="block text-sm mb-1"> AE Reporting Email </label>
                            <input
                                pInputText
                                formControlName="aeReportingEmail"
                                type="email"
                                placeholder="ae.reports@example.com"
                                class="w-full"
                                [class.border-red-500]="hasFieldError('aeReportingEmail')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('aeReportingEmail')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('aeReportingEmail') }}
                            </div>
                        </div>
                    </div>
                </div>
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Post-Market Surveillance (PMS)</h4>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <qc-organization-selector
                            label="PMS Organization"
                            [disabled]="isReadOnly"
                            [useInlineForm]="true"
                            [showCreateButton]="true"
                            [initialValue]="initialPmsOrganization"
                            (organizationSelected)="onPmsOrganizationSelected($event)"
                            (organizationCleared)="onPmsOrganizationCleared()"
                            (organizationCreated)="onPmsOrganizationSelected($event)"
                        />

                        <div class="form-field">
                            <label class="block text-sm mb-1"> PMS Email </label>
                            <input
                                pInputText
                                formControlName="pmsEmail"
                                type="email"
                                placeholder="pms@example.com"
                                class="w-full"
                                [class.border-red-500]="hasFieldError('pmsEmail')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('pmsEmail')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('pmsEmail') }}
                            </div>
                        </div>
                    </div>
                </div>
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Literature Search</h4>

                    <qc-organization-selector
                        label="Literature Search Organization"
                        [disabled]="isReadOnly"
                        [useInlineForm]="true"
                        [showCreateButton]="true"
                        [initialValue]="initialLiteratureOrganization"
                        (organizationSelected)="onLiteratureOrganizationSelected($event)"
                        (organizationCleared)="onLiteratureOrganizationCleared()"
                        (organizationCreated)="onLiteratureOrganizationSelected($event)"
                    />
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <div class="space-y-4">
                        <div class="flex items-center gap-3">
                            <p-checkbox formControlName="qncConductingGvpSelfInspection" [binary]="true" />
                            <label> QNC Conducting GVP Self Inspection </label>
                        </div>

                        <div *ngIf="form.get('qncConductingGvpSelfInspection')?.value" class="form-field">
                            <label class="block text-sm mb-1"> GVP Self Inspection Frequency </label>
                            <p-dropdown
                                formControlName="gvpSelfInspectionFrequency"
                                [options]="gvpSelfInspectionFrequencyOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Select frequency"
                                [disabled]="isReadOnly"
                                styleClass="w-full"
                            />
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Associated SOPs</h4>

                    <qc-sop-manager
                        [label]="'PV Process SOPs'"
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
                    <label class="block text-sm mb-1"> Process Notes </label>
                    <textarea
                        pTextarea
                        formControlName="notes"
                        placeholder="Additional notes about the pharmacovigilance process (e.g., 'Q&C not involved for AE assessment')"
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
export class PvProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.PV_PROCESS;

    initialSopsValue: SopWithRelationship[] = [];
    private lastInitialDataId: string | null = null;

    gvpSelfInspectionFrequencyOptions = [
        { label: 'Weekly', value: 'WEEKLY' },
        { label: 'Monthly', value: 'MONTHLY' },
        { label: 'Quarterly', value: 'QUARTERLY' },
        { label: 'Annually', value: 'ANNUALLY' },
    ];

    createForm(): FormGroup {
        return this.fb.group({
            id: [null],
            aeAssessmentOrganizationId: [''],
            aeReportingEmail: [''],
            pmsOrganizationId: [''],
            pmsEmail: [''],
            literatureSearchOrganizationId: [''],
            qncConductingGvpSelfInspection: [false],
            gvpSelfInspectionFrequency: [''],
            notes: [''],
            sops: [[]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();

        this.form
            .get('qncConductingGvpSelfInspection')
            ?.valueChanges.pipe(takeUntil(this.destroy$))
            .subscribe((enabled: boolean) => {
                if (!enabled) {
                    this.form.patchValue(
                        {
                            gvpSelfInspectionFrequency: '',
                        },
                        { emitEvent: true },
                    );
                }
            });
    }

    override ngOnChanges(changes: SimpleChanges): void {
        if (changes['isReadOnly']) {
            this.updateFormDisabledState();
        }

        if (!changes['initialData']) {
            return;
        }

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

    get initialAeOrganization(): any {
        const organizationId = this.initialData?.aeAssessmentOrganizationId;
        if (organizationId) {
            if (this.initialData?.aeAssessmentOrganization) {
                return {
                    id: organizationId,
                    organizationName: this.initialData.aeAssessmentOrganization.organizationName,
                    organizationType: this.initialData.aeAssessmentOrganization.organizationType,
                    address: this.initialData.aeAssessmentOrganization.address,
                };
            } else {
                return { id: organizationId };
            }
        }
        return null;
    }

    onAeOrganizationSelected(organization: any): void {
        this.form.patchValue({
            aeAssessmentOrganizationId: organization.id,
        });
        // formChange will be emitted automatically by setupFormSubscriptions
    }

    onAeOrganizationCleared(): void {
        this.form.patchValue({
            aeAssessmentOrganizationId: '',
        });
        // formChange will be emitted automatically by setupFormSubscriptions
    }

    get initialPmsOrganization(): any {
        const organizationId = this.initialData?.pmsOrganizationId;
        if (organizationId) {
            if (this.initialData?.pmsOrganization) {
                return {
                    id: organizationId,
                    organizationName: this.initialData.pmsOrganization.organizationName,
                    organizationType: this.initialData.pmsOrganization.organizationType,
                    address: this.initialData.pmsOrganization.address,
                };
            } else {
                return { id: organizationId };
            }
        }
        return null;
    }

    onPmsOrganizationSelected(organization: any): void {
        this.form.patchValue({
            pmsOrganizationId: organization.id,
        });
        // formChange will be emitted automatically by setupFormSubscriptions
    }

    onPmsOrganizationCleared(): void {
        this.form.patchValue({
            pmsOrganizationId: '',
        });
        // formChange will be emitted automatically by setupFormSubscriptions
    }

    get initialLiteratureOrganization(): any {
        const organizationId = this.initialData?.literatureSearchOrganizationId;
        if (organizationId) {
            if (this.initialData?.literatureSearchOrganization) {
                return {
                    id: organizationId,
                    organizationName: this.initialData.literatureSearchOrganization.organizationName,
                    organizationType: this.initialData.literatureSearchOrganization.organizationType,
                    address: this.initialData.literatureSearchOrganization.address,
                };
            } else {
                return { id: organizationId };
            }
        }
        return null;
    }

    onLiteratureOrganizationSelected(organization: any): void {
        this.form.patchValue({
            literatureSearchOrganizationId: organization.id,
        });
        // formChange will be emitted automatically by setupFormSubscriptions
    }

    onLiteratureOrganizationCleared(): void {
        this.form.patchValue({
            literatureSearchOrganizationId: '',
        });
        // formChange will be emitted automatically by setupFormSubscriptions
    }

    onSopsUpdated(sops: SopWithRelationship[]): void {
        this.form.patchValue({
            sops: sops,
        });
        // formChange will be emitted automatically by setupFormSubscriptions
    }

    onSopAdded(sopWithRel: SopWithRelationship): void {
        const currentSops = this.form.get('sops')?.value || [];
        const updatedSops = [...currentSops, sopWithRel];
        this.form.patchValue({
            sops: updatedSops,
        });
        // formChange will be emitted automatically by setupFormSubscriptions
    }

    onSopRemoved(sopId: string): void {
        const currentSops = this.form.get('sops')?.value || [];
        const updatedSops = currentSops.filter((sopWithRel: SopWithRelationship) => {
            const id = (sopWithRel as any)?.sop?.id ?? (sopWithRel as any)?.sopId;
            return id !== sopId;
        });
        this.form.patchValue({
            sops: updatedSops,
        });
        // formChange will be emitted automatically by setupFormSubscriptions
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
}

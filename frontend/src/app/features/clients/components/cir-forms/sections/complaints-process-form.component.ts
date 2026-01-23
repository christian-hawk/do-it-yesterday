import { Component, OnInit, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { takeUntil } from 'rxjs/operators';

import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { OrganizationSelectorComponent } from '../../../../../shared/components/entity-selection';
import {
    SopManagerComponent,
    SopWithRelationship,
} from '../../../../../shared/components/sop-manager/sop-manager.component';

@Component({
    selector: 'qc-complaints-process-form',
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
                    <div class="space-y-4">
                        <qc-organization-selector
                            label="Intake Report Organization"
                            [disabled]="isReadOnly"
                            [useTaggedDisplay]="true"
                            [useInlineForm]="true"
                            [showCreateButton]="true"
                            [initialValue]="initialOrganization"
                            (organizationSelected)="onOrganizationSelected($event)"
                            (organizationCleared)="onOrganizationCleared()"
                            (organizationCreated)="onOrganizationCreated($event)"
                        />

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mt-3">
                            <div class="form-field">
                                <label class="block text-sm mb-1"> Intake Report Email </label>
                                <input
                                    pInputText
                                    formControlName="intakeReportEmail"
                                    type="email"
                                    placeholder="intake@example.com"
                                    class="w-full"
                                    [class.border-red-500]="hasFieldError('intakeReportEmail')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('intakeReportEmail')" class="text-rose-500 text-sm mt-1">
                                    {{ getFieldError('intakeReportEmail') }}
                                </div>
                            </div>

                            <div class="form-field">
                                <label class="block text-sm mb-1"> Intake Report Phone </label>
                                <input
                                    pInputText
                                    formControlName="intakeReportPhone"
                                    placeholder="+1 800 520 5568"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <div class="space-y-4">
                        <div class="form-field">
                            <label class="block text-sm mb-1"> First Provided To Email </label>
                            <input
                                pInputText
                                formControlName="firstProvidedToEmail"
                                type="email"
                                placeholder="first@example.com"
                                class="w-full"
                                [class.border-red-500]="hasFieldError('firstProvidedToEmail')"
                                [readonly]="isReadOnly"
                            />
                            <div *ngIf="getFieldError('firstProvidedToEmail')" class="text-rose-500 text-sm mt-1">
                                {{ getFieldError('firstProvidedToEmail') }}
                            </div>
                            <div class="text-xs text-gray-500 mt-1">Email where intake is first sent</div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div class="form-field">
                                <label class="block text-sm mb-1"> Q&C Receives From Email </label>
                                <input
                                    pInputText
                                    formControlName="qncReceivesFromEmail"
                                    type="email"
                                    placeholder="qnc.receives@example.com"
                                    class="w-full"
                                    [class.border-red-500]="hasFieldError('qncReceivesFromEmail')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('qncReceivesFromEmail')" class="text-rose-500 text-sm mt-1">
                                    {{ getFieldError('qncReceivesFromEmail') }}
                                </div>
                            </div>

                            <div class="form-field">
                                <label class="block text-sm mb-1"> Q&C Sends To Email </label>
                                <input
                                    pInputText
                                    formControlName="qncSendsToEmail"
                                    type="email"
                                    placeholder="qnc.sends@example.com"
                                    class="w-full"
                                    [class.border-red-500]="hasFieldError('qncSendsToEmail')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('qncSendsToEmail')" class="text-rose-500 text-sm mt-1">
                                    {{ getFieldError('qncSendsToEmail') }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
                    <div class="space-y-4">
                        <div class="flex items-center gap-3">
                            <p-checkbox formControlName="reconciliationRequired" [binary]="true" />
                            <label class=" "> Reconciliation Check Required </label>
                        </div>

                        <div *ngIf="form.get('reconciliationRequired')?.value" class="form-field">
                            <label class="block text-sm mb-1"> Reconciliation Frequency </label>
                            <p-dropdown
                                formControlName="reconciliationFrequency"
                                [options]="reconciliationFrequencyOptions"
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
                    <div class="space-y-4">
                        <div class="form-field">
                            <label class="block text-sm mb-1"> Investigation Report From </label>
                            <input
                                pInputText
                                formControlName="investigationReportFrom"
                                placeholder="e.g., Jazz, Client, Third Party"
                                class="w-full"
                                [readonly]="isReadOnly"
                            />
                            <div class="text-xs text-gray-500 mt-1">Entity providing investigation report</div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div class="form-field">
                                <label class="block text-sm mb-1"> Investigation Report Due Days </label>
                                <input
                                    pInputText
                                    type="number"
                                    formControlName="investigationReportDueDays"
                                    placeholder="e.g., 30"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>

                            <div class="form-field">
                                <label class="block text-sm mb-1"> Zen Project Due Days </label>
                                <input
                                    pInputText
                                    type="number"
                                    formControlName="zenProjectDueDays"
                                    placeholder="e.g., 30"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Notes -->
                <div class="form-field">
                    <label class="block text-sm mb-1"> Process Notes </label>
                    <textarea
                        pTextarea
                        formControlName="notes"
                        placeholder="Additional notes about the complaints process (e.g., 'Eversana reports received through iEnvision system')"
                        rows="4"
                        class="w-full"
                        [readonly]="isReadOnly"
                    >
                    </textarea>
                </div>

                <!-- SOPs -->
                <div class="border-b border-b-gray-200 pb-6">
                    <qc-sop-manager
                        label="Related SOPs"
                        [required]="false"
                        [disabled]="isReadOnly"
                        [deferredSave]="true"
                        [initialSops]="initialSopsValue"
                        (sopsUpdated)="onSopsUpdated($event)"
                        (sopAdded)="onSopAdded($event)"
                        (sopRemoved)="onSopRemoved($event)"
                    />
                </div>
            </form>
        </div>
    `,
})
export class ComplaintsProcessFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.COMPLAINTS_PROCESS;

    initialSopsValue: SopWithRelationship[] = [];
    private lastInitialDataId: string | null = null;

    reconciliationFrequencyOptions = [
        { label: 'Weekly', value: 'WEEKLY' },
        { label: 'Monthly', value: 'MONTHLY' },
        { label: 'Quarterly', value: 'QUARTERLY' },
        { label: 'Annually', value: 'ANNUALLY' },
    ];

    createForm(): FormGroup {
        return this.fb.group({
            intakeReportOrganizationId: [''],
            id: [null],
            intakeReportEmail: [''],
            intakeReportPhone: [''],
            firstProvidedToEmail: [''],
            qncReceivesFromEmail: [''],
            qncSendsToEmail: [''],
            reconciliationRequired: [false],
            reconciliationFrequency: [''],
            investigationReportFrom: [''],
            investigationReportDueDays: [null],
            zenProjectDueDays: [null],
            notes: [''],
            sops: [[]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();

        this.form
            .get('reconciliationRequired')
            ?.valueChanges.pipe(takeUntil(this.destroy$))
            .subscribe((required: boolean) => {
                if (!required) {
                    this.form.patchValue(
                        {
                            reconciliationFrequency: '',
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

    protected override setupFormSubscriptions(): void {
        this.form.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((value) => {
            const formData = { ...value } as any;

            if (formData.sops && Array.isArray(formData.sops)) {
                formData.sops = formData.sops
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
            this.formChange.emit(formData);
        });

        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe((status) => {
            this.validationChange.emit(status === 'VALID');
        });
    }

    private cachedInitialOrganization: any = null;
    private lastInitialDataHash: string = '';

    get initialOrganization(): any {
        const currentHash = this.getInitialDataHash();
        if (currentHash !== this.lastInitialDataHash) {
            this.refreshCachedOrganization();
            this.lastInitialDataHash = currentHash;
        }
        return this.cachedInitialOrganization;
    }

    private refreshCachedOrganization(): void {
        if (this.initialData?.intakeReportOrganizationId) {
            this.cachedInitialOrganization = {
                id: this.initialData.intakeReportOrganizationId,
                organizationName: this.initialData.intakeReportOrganizationName || '',
            };
        } else {
            this.cachedInitialOrganization = null;
        }
    }

    private getInitialDataHash(): string {
        if (!this.initialData) return '';
        return JSON.stringify({
            intakeReportOrganizationId: this.initialData.intakeReportOrganizationId,
            intakeReportOrganizationName: this.initialData.intakeReportOrganizationName,
        });
    }

    onOrganizationSelected(organization: any): void {
        this.form.patchValue({
            intakeReportOrganizationId: organization.id,
        });
    }

    onOrganizationCleared(): void {
        this.form.patchValue({
            intakeReportOrganizationId: '',
        });
    }

    onOrganizationCreated(organization: any): void {
        this.form.patchValue({
            intakeReportOrganizationId: organization.id,
        });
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
            const id = (sopWithRel as any)?.sop?.id ?? (sopWithRel as any)?.sopId;
            return id !== sopId;
        });
        this.form.patchValue({
            sops: updatedSops,
        });
    }
}

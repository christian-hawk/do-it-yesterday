import { Component, OnInit } from '@angular/core';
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
                                styleClass="w-full"
                            />
                        </div>
                    </div>
                </div>

                <div class="border-b border-b-gray-200 pb-6">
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
                        [initialSops]="initialSops"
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
            notes: [''],
            sops: [[]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();

        if (this.initialData) {
            this.form.patchValue(this.initialData);
        }
    }

    protected override setupFormSubscriptions(): void {
        this.form.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((value) => {
            const formData = { ...value } as any;

           
            if (formData.sops && Array.isArray(formData.sops) && formData.sops.length > 0) {
                const transformedSops = formData.sops
                    .map((sopWithRel: any) => {
                        const sopData = sopWithRel.sop?.data || sopWithRel.sop;
                        if (sopData?.id) {
                           
                            const isNewSop = sopData._isNew || (typeof sopData.id === 'string' && sopData.id.startsWith('temp-'));
                            if (isNewSop) {
                                
                                return {
                                    ...sopData,
                                    _isNew: true,
                                    relationshipId: sopWithRel.relationshipId || undefined,
                                };
                            }
                            return {
                                sopId: sopData.id,
                                relationshipId: sopWithRel.relationshipId || undefined,
                            };
                        }
                        if (sopWithRel.sopId && !sopWithRel.sop) {
                            return {
                                sopId: sopWithRel.sopId,
                                relationshipId: sopWithRel.relationshipId || undefined,
                            };
                        }
                        return null;
                    })
                    .filter(Boolean);

                if (transformedSops.length > 0) {
                    formData.sops = transformedSops;
                }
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

    private _cachedInitialSops: SopWithRelationship[] = [];
    private _initialDataProcessed = false;
    private initialSopIds: Set<string> = new Set();

    get initialSops(): SopWithRelationship[] {
        if (!this._initialDataProcessed) {
            const sops = this.initialData?.sops || [];
            const validSops = (Array.isArray(sops) ? sops : []).filter(
                (sopWithRel) =>
                    sopWithRel &&
                    typeof sopWithRel === 'object' &&
                    sopWithRel.sop &&
                    typeof sopWithRel.sop === 'object' &&
                    sopWithRel.sop.id,
            );

            this._cachedInitialSops = validSops;
            this.initialSopIds = new Set(validSops.map(s => s.sop.id));
            this._initialDataProcessed = true;
        }
        return this._cachedInitialSops;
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

        const formData = { ...this.form.value } as any;
        if (formData.sops && Array.isArray(formData.sops) && formData.sops.length > 0) {
            const transformedSops = formData.sops
                .map((sopWithRel: any) => {
                    const sopData = sopWithRel.sop?.data || sopWithRel.sop;
                    if (sopData?.id) {
                        const isNewSop = sopData._isNew || (typeof sopData.id === 'string' && sopData.id.startsWith('temp-'));
                        if (isNewSop) {
                           
                            return {
                                ...sopData,
                                _isNew: true,
                                relationshipId: sopWithRel.relationshipId || undefined,
                            };
                        }
                        return {
                            sopId: sopData.id,
                            relationshipId: sopWithRel.relationshipId || undefined,
                        };
                    }
                    if (sopWithRel.sopId && !sopWithRel.sop) {
                        return {
                            sopId: sopWithRel.sopId,
                            relationshipId: sopWithRel.relationshipId || undefined,
                        };
                    }
                    return null;
                })
                .filter(Boolean);
            formData.sops = transformedSops;
        }
        this.formChange.emit(formData);
    }

    onSopRemoved(sopId: string): void {
        const currentSops = this.form.get('sops')?.value || [];
        const updatedSops = currentSops.filter((sopWithRel: SopWithRelationship) => {
            return sopWithRel?.sop?.id && sopWithRel.sop.id !== sopId;
        });
        this.form.patchValue({
            sops: updatedSops,
        });

        const formData = { ...this.form.value } as any;
        formData.deletedSopIds = this.getDeletedSopIds();

        if (formData.sops && Array.isArray(formData.sops) && formData.sops.length > 0) {
            const transformedSops = formData.sops
                .map((sopWithRel: any) => {
                    const sopData = sopWithRel.sop?.data || sopWithRel.sop;
                    if (sopData?.id) {
                        const isNewSop = sopData._isNew || (typeof sopData.id === 'string' && sopData.id.startsWith('temp-'));
                        if (isNewSop) {
                            
                            return {
                                ...sopData,
                                _isNew: true,
                                relationshipId: sopWithRel.relationshipId || undefined,
                            };
                        }
                        return {
                            sopId: sopData.id,
                            relationshipId: sopWithRel.relationshipId || undefined,
                        };
                    }
                    if (sopWithRel.sopId && !sopWithRel.sop) {
                        return {
                            sopId: sopWithRel.sopId,
                            relationshipId: sopWithRel.relationshipId || undefined,
                        };
                    }
                    return null;
                })
                .filter(Boolean);
            formData.sops = transformedSops;
        }
        this.formChange.emit(formData);
    }

    private getDeletedSopIds(): string[] {
        const currentSops = this.form.get('sops')?.value || [];
        const currentSopIds = new Set(
            currentSops
                .map((s: SopWithRelationship) => s?.sop?.id)
                .filter(Boolean)
        );

        return Array.from(this.initialSopIds).filter(id => !currentSopIds.has(id));
    }
}

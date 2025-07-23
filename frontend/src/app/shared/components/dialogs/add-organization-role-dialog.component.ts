import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogBaseComponent } from '@/app/core/components';
import { OrganizationSelectorComponent } from '../entity-selection/organization-selector.component';
import { OrganizationResponseDto } from '@qc/shared';
import { OrganizationType } from '@qc/shared/enums';
import { Button } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';

export interface OrganizationRoleData {
    organizationId: string;
    organizationName: string;
    roleType: string;
    isPrimaryForRole: boolean;
    notes?: string;
}

@Component({
    selector: 'qc-add-organization-role-dialog',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        OrganizationSelectorComponent,
        Button,
        DropdownModule,
        TextareaModule,
        CheckboxModule,
    ],
    template: `
        <div class="dialog-container">
            <div class="dialog-header">
                <h2 class="text-xl font-semibold text-gray-900">Organization Role</h2>
                <button type="button" class="p-2 hover:bg-gray-100 rounded-lg" (click)="close()">
                    <i class="pi pi-times text-gray-400"></i>
                </button>
            </div>

            <div class="dialog-content">
                <form [formGroup]="organizationRoleForm" class="space-y-4">
                    <div>
                        <qc-organization-selector
                            label="Organization"
                            [required]="true"
                            [showCreateButton]="true"
                            [useInlineForm]="true"
                            [initialValue]="selectedOrganization"
                            (organizationSelected)="onOrganizationSelected($event)"
                            (organizationCleared)="onOrganizationCleared()"
                            (organizationCreated)="onOrganizationSelected($event)"
                            (createModeChange)="onOrganizationCreateModeChange($event)"
                        />
                    </div>

                    <div *ngIf="!organizationSelectorInCreateMode">
                        <label class="block mb-2">Role Type *</label>
                        <p-dropdown
                            formControlName="roleType"
                            [options]="organizationTypeOptions"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select role type"
                            class="w-full"
                        />
                    </div>

                    <div *ngIf="!organizationSelectorInCreateMode">
                        <label class="block mb-2">
                            <input type="checkbox" formControlName="isPrimaryForRole" class="mr-2" />
                            Primary for this role
                        </label>
                    </div>

                    <div *ngIf="!organizationSelectorInCreateMode">
                        <label class="block mb-2">Notes</label>
                        <textarea
                            pTextarea
                            formControlName="notes"
                            placeholder="Additional notes..."
                            rows="3"
                            class="w-full"
                        ></textarea>
                    </div>
                </form>
            </div>

            <div *ngIf="!organizationSelectorInCreateMode" class="dialog-footer">
                <p-button label="Cancel" severity="secondary" variant="outlined" (onClick)="close()" />
                <p-button
                    label="Save"
                    severity="primary"
                    (onClick)="save()"
                    [disabled]="!organizationRoleForm.valid || !selectedOrganization"
                />
            </div>
        </div>
    `,
    styles: [
        `
            .dialog-container {
                width: 500px;
                max-width: 90vw;
                background: white;
                border-radius: 8px;
                box-shadow:
                    0 20px 25px -5px rgba(0, 0, 0, 0.1),
                    0 10px 10px -5px rgba(0, 0, 0, 0.04);
            }

            .dialog-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 1.5rem;
                border-bottom: 1px solid #e5e7eb;
            }

            .dialog-content {
                padding: 1.5rem;
            }

            .dialog-footer {
                display: flex;
                justify-content: flex-end;
                gap: 0.5rem;
                padding: 1.5rem;
                border-top: 1px solid #e5e7eb;
            }
        `,
    ],
})
export class AddOrganizationRoleDialogComponent extends DialogBaseComponent implements OnInit {
    @Output() organizationRoleAdded = new EventEmitter<OrganizationRoleData>();

    private fb = inject(FormBuilder);

    organizationRoleForm!: FormGroup;
    selectedOrganization: OrganizationResponseDto | null = null;
    organizationSelectorInCreateMode = false;

    organizationTypeOptions = Object.values(OrganizationType).map((value) => ({ label: value, value }));

    constructor() {
        super();
    }

    ngOnInit(): void {
        this.initForm();
    }

    private initForm(): void {
        this.organizationRoleForm = this.fb.group({
            roleType: ['', Validators.required],
            isPrimaryForRole: [false],
            notes: [''],
        });
    }

    onOrganizationSelected(organization: OrganizationResponseDto): void {
        this.selectedOrganization = organization;
    }

    onOrganizationCleared(): void {
        this.selectedOrganization = null;
    }

    onOrganizationCreateModeChange(isInCreateMode: boolean): void {
        this.organizationSelectorInCreateMode = isInCreateMode;
    }

    save(): void {
        if (this.organizationRoleForm.valid && this.selectedOrganization) {
            const roleData: OrganizationRoleData = {
                organizationId: this.selectedOrganization.id,
                organizationName: this.selectedOrganization.organizationName,
                roleType: this.organizationRoleForm.value.roleType,
                isPrimaryForRole: this.organizationRoleForm.value.isPrimaryForRole,
                notes: this.organizationRoleForm.value.notes,
            };

            this.organizationRoleAdded.emit(roleData);
            this.close(true);
        }
    }
}

import { Component, OnInit, signal, computed, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { FormGroup } from '@angular/forms';
import { OrganizationDisplayComponent, OrganizationFormComponent } from './organizations';
import { ContactResponseDto } from '@qc/shared';
import { OrganizationSelectorComponent } from '../../../../../shared/components/entity-selection/organization-selector.component';
import { ButtonModule } from 'primeng/button';

enum OrganizationFormMode {
    SEARCH = 'search',
    CREATE = 'create',
    EDIT = 'edit',
    DISPLAY = 'display',
}

interface OrganizationOption {
    id: string;
    organizationName: string;
    organizationType: string;
    address?: string;
    hasDel?: boolean;
    delNumber?: string;
    hasNhpSiteLicence?: boolean;
    nhpSiteLicence?: string;
    hasMdel?: boolean;
    mdelNumber?: string;
    hasDealersLicence?: boolean;
    dealersLicence?: string;
    notes?: string;
}

interface ContactWithRole extends ContactResponseDto {
    roleDescription?: string;
    context?: string;
}

@Component({
    selector: 'qc-organizations-form',
    standalone: true,
    imports: [
        CommonModule,
        OrganizationDisplayComponent,
        OrganizationFormComponent,
        OrganizationSelectorComponent,
        ButtonModule,
    ],
    template: `
        <div class="space-y-6">
            <ng-container *ngIf="mode() === 'search'">
                <qc-organization-selector
                    [label]="'Organization'"
                    [required]="true"
                    [showCreateButton]="false"
                    (organizationSelected)="onOrganizationSelected($event)"
                    (organizationCleared)="switchToSearchMode()"
                    (validationChange)="onOrganizationValidationChange($event)"
                    #organizationSelector
                />
                <div class="mt-4 flex justify-end">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="switchToCreateMode()"
                        icon="pi pi-plus"
                        label="Add New Organization"
                        size="small"
                    />
                </div>
            </ng-container>

            <qc-organization-display
                *ngIf="mode() === 'display'"
                [organization]="selectedOrganization()"
                (editRequested)="switchToEditMode()"
            />

            <qc-organization-form
                *ngIf="mode() === 'create' || mode() === 'edit'"
                [mode]="mode() === 'edit' ? 'edit' : 'create'"
                [organization]="selectedOrganization()"
                (save)="onOrganizationSaved($event)"
                (cancel)="onFormCancel()"
            />
        </div>
    `,
})
export class OrganizationsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.ORGANIZATIONS;

    @ViewChild('organizationSelector') organizationSelector!: OrganizationSelectorComponent;

    mode = signal<OrganizationFormMode>(OrganizationFormMode.SEARCH);
    selectedOrganization = signal<OrganizationOption | null>(null);

    isFormValid = computed(() => {
        if (this.mode() === OrganizationFormMode.SEARCH) {
            // In search mode, we need an organization to be selected
            return !!this.selectedOrganization();
        }
        if (this.mode() === OrganizationFormMode.DISPLAY) {
            return true;
        }
        return this.form?.valid ?? false;
    });

    createForm(): FormGroup {
        return this.fb.group({
            id: [''],
            organizationName: [''],
            organizationType: [''],
            address: [''],
            hasDel: [false],
            delNumber: [''],
            hasNhpSiteLicence: [false],
            nhpSiteLicence: [''],
            hasMdel: [false],
            mdelNumber: [''],
            hasDealersLicence: [false],
            dealersLicence: [''],
            notes: [''],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
        this.setupValidationWatcher();

        if (this.initialData && this.initialData.id) {
            this.selectedOrganization.set(this.initialData);
            this.mode.set(OrganizationFormMode.DISPLAY);
        }
    }

    private setupValidationWatcher(): void {
        if (this.form) {
            this.form.statusChanges.subscribe(() => {
                this.validationChange.emit(this.isFormValid());
            });
        }
    }

    onOrganizationSelected(organization: OrganizationOption): void {
        this.selectedOrganization.set(organization);
        this.mode.set(OrganizationFormMode.DISPLAY);
        this.form.patchValue({
            id: organization.id,
            organizationName: organization.organizationName,
            organizationType: organization.organizationType,
            address: organization.address,
            hasDel: organization.hasDel ?? !!organization.delNumber,
            delNumber: organization.delNumber,
            hasNhpSiteLicence: organization.hasNhpSiteLicence ?? !!organization.nhpSiteLicence,
            nhpSiteLicence: organization.nhpSiteLicence,
            hasMdel: organization.hasMdel ?? !!organization.mdelNumber,
            mdelNumber: organization.mdelNumber,
            hasDealersLicence: organization.hasDealersLicence ?? !!organization.dealersLicence,
            dealersLicence: organization.dealersLicence,
            notes: organization.notes,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isFormValid());
    }

    switchToCreateMode(): void {
        this.mode.set(OrganizationFormMode.CREATE);
        this.selectedOrganization.set(null);
        this.form.reset({
            organizationName: '',
            organizationType: '',
            address: '',
            hasDel: false,
            delNumber: '',
            hasNhpSiteLicence: false,
            nhpSiteLicence: '',
            hasMdel: false,
            mdelNumber: '',
            hasDealersLicence: false,
            dealersLicence: '',
            notes: '',
        });
        this.validationChange.emit(this.isFormValid());
    }

    switchToEditMode(): void {
        this.mode.set(OrganizationFormMode.EDIT);
    }

    switchToDisplayMode(): void {
        this.mode.set(OrganizationFormMode.DISPLAY);
    }

    switchToSearchMode(): void {
        this.mode.set(OrganizationFormMode.SEARCH);
        this.selectedOrganization.set(null);
        this.form.reset({
            organizationName: '',
            organizationType: '',
            address: '',
            hasDel: false,
            delNumber: '',
            hasNhpSiteLicence: false,
            nhpSiteLicence: '',
            hasMdel: false,
            mdelNumber: '',
            hasDealersLicence: false,
            dealersLicence: '',
            notes: '',
        });
        this.validationChange.emit(this.isFormValid());
    }

    onOrganizationSaved(organization: OrganizationOption): void {
        this.selectedOrganization.set(organization);
        this.form.patchValue(organization);
        this.formChange.emit(organization);
        this.switchToDisplayMode();
    }

    onFormCancel(): void {
        if (this.selectedOrganization()) {
            this.switchToDisplayMode();
        } else {
            this.switchToSearchMode();
        }
    }

    onOrganizationValidationChange(isValid: boolean): void {
        // This helps with form validation in search mode
        this.validationChange.emit(this.isFormValid());
    }

    validateAndShowErrors(): void {
        console.log('Organizations form: validateAndShowErrors() called for section', this.sectionId);
        console.log('Organizations form: mode =', this.mode(), 'organizationSelector =', !!this.organizationSelector);
        if (this.mode() === OrganizationFormMode.SEARCH && this.organizationSelector) {
            console.log('Organizations form: calling markAsTouched on organization selector');
            this.organizationSelector.markAsTouched();
        } else {
            console.log('Organizations form: not calling markAsTouched - not in search mode or no selector');
        }
    }

    override validate(): boolean {
        console.log('Organizations form: validate() called for section', this.sectionId);
        console.log('Organizations form: mode =', this.mode());
        console.log('Organizations form: selectedOrganization =', this.selectedOrganization());
        const isValid = this.isFormValid();
        console.log('Organizations form: isValid =', isValid);
        if (!isValid) {
            console.log('Organizations form: form is invalid, calling validateAndShowErrors');
            this.validateAndShowErrors();
        }
        console.log('Organizations form: emitting validation change', isValid);
        this.validationChange.emit(isValid);
        return isValid;
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
    }
}

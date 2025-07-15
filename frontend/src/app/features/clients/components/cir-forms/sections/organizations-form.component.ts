import { Component, OnInit, signal, computed, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { FormGroup } from '@angular/forms';
import { OrganizationDisplayComponent } from './organizations';
import { OrganizationFormComponent } from '../../../../../shared/components/entity-selection/organization-form.component';
import { ContactResponseDto, CreateOrganizationRequestDto, OrganizationResponseDto } from '@qc/shared';
import { OrganizationType } from '@qc/shared/enums';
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
    organizationType: OrganizationType;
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
        <div class="organizations-form">
            <div *ngIf="mode() === 'search'">
                <qc-organization-selector
                    #organizationSelector
                    [label]="'Organization'"
                    [required]="true"
                    [disabled]="isReadOnly"
                    [showCreateButton]="true"
                    [initialValue]="selectedOrganization()"
                    (organizationSelected)="onOrganizationSelected($event)"
                    (organizationCleared)="onOrganizationCleared()"
                    (validationChange)="onOrganizationValidationChange($event)"
                />
            </div>

            <qc-organization-display
                *ngIf="mode() === 'display'"
                [organization]="selectedOrganization()"
                (editRequested)="switchToEditMode()"
            />

            <qc-organization-form
                *ngIf="mode() === 'create' || mode() === 'edit'"
                [mode]="mode() === 'edit' ? 'edit' : 'create'"
                [organization]="selectedOrganizationForForm()"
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

    onOrganizationCleared(): void {
        this.selectedOrganization.set(null);
        this.switchToSearchMode();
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

    // Helper method to convert OrganizationOption to OrganizationResponseDto
    private convertToResponseDto(organization: OrganizationOption | null): OrganizationResponseDto | null {
        if (!organization) return null;
        
        return {
            id: organization.id,
            organizationName: organization.organizationName,
            organizationType: organization.organizationType,
            address: organization.address || '',
            hasDel: organization.hasDel || false,
            delNumber: organization.delNumber || '',
            hasNhpSiteLicence: organization.hasNhpSiteLicence || false,
            nhpSiteLicence: organization.nhpSiteLicence || '',
            hasMdel: organization.hasMdel || false,
            mdelNumber: organization.mdelNumber || '',
            hasDealersLicence: organization.hasDealersLicence || false,
            dealersLicence: organization.dealersLicence || '',
            notes: organization.notes || '',
            clientRecordId: '', // Will be set by backend
            createdAt: new Date(), // Will be set by backend
            updatedAt: new Date(), // Will be set by backend
        };
    }

    // Computed property for organization form input
    selectedOrganizationForForm = computed(() => {
        return this.convertToResponseDto(this.selectedOrganization());
    });

    onOrganizationSaved(organizationData: CreateOrganizationRequestDto): void {
        // Convert CreateOrganizationRequestDto to OrganizationOption
        const organizationOption: OrganizationOption = {
            id: '', // Will be generated by backend
            organizationName: organizationData.organizationName,
            organizationType: organizationData.organizationType,
            address: organizationData.address,
            hasDel: organizationData.hasDel,
            delNumber: organizationData.delNumber,
            hasNhpSiteLicence: organizationData.hasNhpSiteLicence,
            nhpSiteLicence: organizationData.nhpSiteLicence,
            hasMdel: organizationData.hasMdel,
            mdelNumber: organizationData.mdelNumber,
            hasDealersLicence: organizationData.hasDealersLicence,
            dealersLicence: organizationData.dealersLicence,
            notes: organizationData.notes,
        };

        this.selectedOrganization.set(organizationOption);
        this.form.patchValue(organizationOption);
        this.formChange.emit(organizationOption);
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
        if (this.mode() === OrganizationFormMode.SEARCH && this.organizationSelector) {
            this.organizationSelector.markAsTouched();
        }
    }

    override validate(): boolean {
        const isValid = this.isFormValid();
        if (!isValid) {
            this.validateAndShowErrors();
        }
        this.validationChange.emit(isValid);
        return isValid;
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
    }
}
